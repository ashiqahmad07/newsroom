import {
  ConflictException,
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import type { Env } from "../../common/config/env.schema";
import type { RequestContext } from "../../common/auth/auth.types";
import { DRIZZLE } from "../../database/database.constants";
import type { AppDatabase } from "../../database/database.module";
import { stories } from "../../database/schema/stories";
import { syndicationRuns } from "../../database/schema/syndication";
import { sections } from "../../database/schema/taxonomy";
import { AssetsService } from "../media/assets.service";
import { PublishingService } from "../publishing/publishing.service";
import { ContentTypesService } from "../stories/content-types.service";
import { StoriesService } from "../stories/stories.service";
import { parseArticle } from "./ittefaq/article-parser";
import {
  categoriesBySlug,
  LATEST_NEWS_PATH,
  type IttefaqCategory,
} from "./ittefaq/categories";
import { IttefaqFetcher, normalizeIttefaqUrl } from "./ittefaq/fetcher";
import { parseArticleLinks } from "./ittefaq/list-parser";
import { importArticleImages } from "./ittefaq/media-import";
import { nextSlugCandidate, slugifyHeadline } from "./ittefaq/slug";
import { blocksToProseMirror } from "./ittefaq/to-prosemirror";
import { ITTEFAQ_ORIGIN, type ArticleLink } from "./ittefaq/types";
import { parseBangladeshDayRange } from "./ittefaq/date-range";
import { fetchCategoryLinksInRange } from "./ittefaq/fetch-links-in-range";

export type RunImportOpts = {
  mode: "latest" | "date" | "range";
  categories?: string[];
  perCategory?: number;
  dateFrom?: string;
  dateTo?: string;
  triggeredBy?: string;
  ctx: RequestContext;
};

export type RunStats = {
  found: number;
  matched?: number;
  imported: number;
  skipped: number;
  failed: number;
  dateFrom?: string;
  dateTo?: string;
  errors: { url: string; error: string }[];
  imageFailures: { url: string; error: string }[];
};

const SOURCE_NAME = "ittefaq";
const ADVISORY_LOCK_KEY = 88442201;

@Injectable()
export class SyndicationService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SyndicationService.name);
  private running = false;
  private schedulerTimer?: ReturnType<typeof setInterval>;
  private lastFinishedAt?: Date;

  constructor(
    @Inject(DRIZZLE) private readonly db: AppDatabase,
    private readonly config: ConfigService<Env, true>,
    private readonly storiesService: StoriesService,
    private readonly contentTypes: ContentTypesService,
    private readonly assets: AssetsService,
    private readonly publishing: PublishingService,
  ) {}

  onModuleInit() {
    this.schedulerTimer = setInterval(() => {
      void this.maybeRunScheduled();
    }, 60_000);
  }

  onModuleDestroy() {
    if (this.schedulerTimer) clearInterval(this.schedulerTimer);
  }

  getStatus() {
    return {
      running: this.running,
      lastFinishedAt: this.lastFinishedAt?.toISOString() ?? null,
      enabled: this.config.get("SYNDICATION_ENABLED", { infer: true }),
    };
  }

  listRuns(limit = 20) {
    return this.db
      .select()
      .from(syndicationRuns)
      .orderBy(desc(syndicationRuns.startedAt))
      .limit(Math.min(100, Math.max(1, limit)));
  }

  async getRun(id: string) {
    const [row] = await this.db
      .select()
      .from(syndicationRuns)
      .where(eq(syndicationRuns.id, id))
      .limit(1);
    return row ?? null;
  }

  /** Fire-and-forget entry used by the controller. */
  startRunAsync(opts: RunImportOpts): Promise<string> {
    if (this.running) {
      throw new ConflictException("A syndication run is already in progress");
    }
    return this.createRunRow(opts).then((runId) => {
      void this.executeRun(runId, opts).catch((err) => {
        this.logger.error(`Syndication run ${runId} crashed`, err);
      });
      return runId;
    });
  }

  private async createRunRow(opts: RunImportOpts): Promise<string> {
    const [row] = await this.db
      .insert(syndicationRuns)
      .values({
        sourceName: SOURCE_NAME,
        mode: opts.mode,
        status: "running",
        stats: {},
        triggeredBy: opts.triggeredBy ?? opts.ctx.user.staffUserId ?? "api",
      })
      .returning({ id: syndicationRuns.id });
    if (!row) throw new Error("Failed to create syndication run");
    return row.id;
  }

  private async executeRun(runId: string, opts: RunImportOpts) {
    const locked = await this.tryAdvisoryLock();
    if (!locked) {
      await this.finalizeRun(runId, "failed", {
        found: 0,
        imported: 0,
        skipped: 0,
        failed: 1,
        errors: [{ url: "", error: "Could not acquire advisory lock" }],
        imageFailures: [],
      });
      return;
    }

    this.running = true;
    const stats: RunStats = {
      found: 0,
      imported: 0,
      skipped: 0,
      failed: 0,
      errors: [],
      imageFailures: [],
    };

    try {
      const delayMs = this.config.get("SYNDICATION_DELAY_MS", { infer: true });
      const userAgent = this.config.get("SYNDICATION_USER_AGENT", {
        infer: true,
      });
      const perCategory =
        opts.perCategory ??
        this.config.get("SYNDICATION_PER_CATEGORY", { infer: true }) ??
        20;
      const fetcher = new IttefaqFetcher({ delayMs, userAgent });

      if (opts.mode === "date" || opts.mode === "range") {
        if (!opts.dateFrom) {
          throw new Error("dateFrom is required for date/range mode");
        }
        const range = parseBangladeshDayRange(opts.dateFrom, opts.dateTo);
        stats.dateFrom = range.dateFrom;
        stats.dateTo = range.dateTo;

        const categories = categoriesBySlug(opts.categories);
        const seenIds = new Set<string>();

        for (const category of categories) {
          let links: ArticleLink[];
          try {
            links = await fetchCategoryLinksInRange(category, range, fetcher);
          } catch (err) {
            stats.failed++;
            stats.errors.push({
              url: `${ITTEFAQ_ORIGIN}${category.path}`,
              error: err instanceof Error ? err.message : String(err),
            });
            continue;
          }

          stats.matched = (stats.matched ?? 0) + links.length;

          for (const link of links) {
            if (seenIds.has(link.id)) {
              stats.skipped++;
              continue;
            }
            seenIds.add(link.id);
            stats.found++;
            await this.importArticleLink(
              link,
              category,
              fetcher,
              opts,
              stats,
            );
          }
        }
      } else {
        const categories =
          opts.mode === "latest" && !opts.categories?.length
            ? ([
                {
                  path: LATEST_NEWS_PATH,
                  nameBn: "সর্বশেষ",
                  sectionSlug: "national",
                },
              ] satisfies IttefaqCategory[])
            : categoriesBySlug(opts.categories);

        for (const category of categories) {
          await this.importCategoryLatest(
            category,
            perCategory,
            fetcher,
            opts,
            stats,
          );
        }
      }

      const status =
        stats.failed > 0 && stats.imported === 0
          ? "failed"
          : stats.failed > 0
            ? "partial"
            : "success";
      await this.finalizeRun(runId, status, stats);
    } catch (err) {
      stats.errors.push({
        url: "",
        error: err instanceof Error ? err.message : String(err),
      });
      await this.finalizeRun(runId, "failed", stats);
    } finally {
      this.running = false;
      this.lastFinishedAt = new Date();
      await this.releaseAdvisoryLock();
    }
  }

  private async importCategoryLatest(
    category: IttefaqCategory,
    perCategory: number,
    fetcher: IttefaqFetcher,
    opts: RunImportOpts,
    stats: RunStats,
  ) {
    const listUrl = `${ITTEFAQ_ORIGIN}${category.path}`;
    let html: string;
    try {
      html = await fetcher.fetchHtml(listUrl);
    } catch (err) {
      stats.failed++;
      stats.errors.push({
        url: listUrl,
        error: err instanceof Error ? err.message : String(err),
      });
      return;
    }

    const links = parseArticleLinks(html).slice(0, perCategory);
    stats.found += links.length;

    for (const link of links) {
      await this.importArticleLink(link, category, fetcher, opts, stats);
    }
  }

  private async importArticleLink(
    link: ArticleLink,
    category: IttefaqCategory,
    fetcher: IttefaqFetcher,
    opts: RunImportOpts,
    stats: RunStats,
  ) {
    try {
      const existing = await this.findBySourceRef(link.id);
      // Active copy already present — skip (dedupe).
      if (existing && !existing.deletedAt) {
        stats.skipped++;
        return;
      }

      const articleHtml = await fetcher.fetchHtml(link.url);
      const parsed = parseArticle(articleHtml, link.url);

      const media = await importArticleImages(
        parsed,
        this.assets,
        opts.ctx,
        async (url) => this.fetchBinary(url, fetcher),
      );
      stats.imageFailures.push(...media.failures);

      const body = blocksToProseMirror(parsed.blocks, media.assetIdByUrl);
      const sectionId = await this.resolveSectionId(
        category.sectionSlug,
        opts.ctx.publicationId,
      );

      // Soft-deleted prior import: restore + refresh instead of INSERT
      // (unique source_ref / slug would otherwise fail).
      const storyId = existing?.deletedAt
        ? await this.restoreSyndicatedStory(existing.id, {
            headline: parsed.headline,
            body,
            primarySectionId: sectionId,
            parsed,
            mediaHeroAssetId: media.heroAssetId ?? null,
            opts,
          })
        : await this.createSyndicatedStory({
            headline: parsed.headline,
            body,
            primarySectionId: sectionId,
            parsed,
            mediaHeroAssetId: media.heroAssetId ?? null,
            opts,
          });

      if (this.config.get("SYNDICATION_AUTO_PUBLISH", { infer: true })) {
        try {
          await this.publishing.submit(storyId, {}, opts.ctx);
          await this.publishing.publish(storyId, {}, opts.ctx);
        } catch (pubErr) {
          stats.errors.push({
            url: parsed.url,
            error: `imported but publish failed: ${
              pubErr instanceof Error ? pubErr.message : String(pubErr)
            }`,
          });
        }
      }

      stats.imported++;
    } catch (err) {
      stats.failed++;
      stats.errors.push({
        url: link.url,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  private async createSyndicatedStory(args: {
    headline: string;
    body: Record<string, unknown>;
    primarySectionId: string | null;
    parsed: ReturnType<typeof parseArticle>;
    mediaHeroAssetId: string | null;
    opts: RunImportOpts;
  }): Promise<string> {
    const contentType = await this.resolveContentType(args.opts.ctx.publicationId);
    const slug = await this.allocateSlug(
      args.headline,
      args.opts.ctx.publicationId,
    );

    const created = await this.storiesService.create(
      {
        contentTypeId: contentType.id,
        headline: args.headline,
      },
      args.opts.ctx,
    );

    await this.storiesService.autosave(
      created.id,
      {
        headline: args.headline,
        slug,
        body: args.body,
        primarySectionId: args.primarySectionId,
        customFields: {
          dek: args.parsed.summary ?? "",
          dateline: "দৈনিক ইত্তেফাক",
        },
        seo: {
          metaTitle: args.headline,
          metaDescription: args.parsed.summary ?? "",
          canonical: args.parsed.url,
          originalSource: "দৈনিক ইত্তেফাক",
          originalUrl: args.parsed.url,
          heroAssetId: args.mediaHeroAssetId,
        },
      },
      args.opts.ctx,
    );

    await this.db
      .update(stories)
      .set({
        sourceName: SOURCE_NAME,
        sourceRef: args.parsed.sourceRef,
        sourceUrl: args.parsed.url,
        updatedAt: new Date(),
      })
      .where(eq(stories.id, created.id));

    return created.id;
  }

  private async restoreSyndicatedStory(
    storyId: string,
    args: {
      headline: string;
      body: Record<string, unknown>;
      primarySectionId: string | null;
      parsed: ReturnType<typeof parseArticle>;
      mediaHeroAssetId: string | null;
      opts: RunImportOpts;
    },
  ): Promise<string> {
    await this.db
      .update(stories)
      .set({ deletedAt: null, updatedAt: new Date() })
      .where(eq(stories.id, storyId));

    const [row] = await this.db
      .select({ slug: stories.slug })
      .from(stories)
      .where(eq(stories.id, storyId))
      .limit(1);

    await this.storiesService.autosave(
      storyId,
      {
        headline: args.headline,
        ...(row?.slug ? { slug: row.slug } : {}),
        body: args.body,
        primarySectionId: args.primarySectionId,
        customFields: {
          dek: args.parsed.summary ?? "",
          dateline: "দৈনিক ইত্তেফাক",
        },
        seo: {
          metaTitle: args.headline,
          metaDescription: args.parsed.summary ?? "",
          canonical: args.parsed.url,
          originalSource: "দৈনিক ইত্তেফাক",
          originalUrl: args.parsed.url,
          heroAssetId: args.mediaHeroAssetId,
        },
      },
      args.opts.ctx,
    );

    await this.db
      .update(stories)
      .set({
        sourceName: SOURCE_NAME,
        sourceRef: args.parsed.sourceRef,
        sourceUrl: args.parsed.url,
        updatedAt: new Date(),
      })
      .where(eq(stories.id, storyId));

    return storyId;
  }

  private async fetchBinary(
    url: string,
    fetcher: IttefaqFetcher,
  ): Promise<{ buffer: Buffer; contentType: string }> {
    // Reuse delay/UA via a direct fetch after throttle by calling fetchHtml's delay
    // through a small private path — images use the same delay gate via fetchHtml's
    // sibling: call normalize + fetch with UA.
    const normalized = normalizeIttefaqUrl(url);
    // Force throttle by fetching through fetcher's public API isn't available for
    // binary; apply a short delay here matching config.
    await new Promise((r) =>
      setTimeout(r, this.config.get("SYNDICATION_DELAY_MS", { infer: true })),
    );
    const res = await fetch(normalized, {
      headers: {
        "User-Agent": this.config.get("SYNDICATION_USER_AGENT", {
          infer: true,
        }),
      },
    });
    if (!res.ok) throw new Error(`image HTTP ${res.status}`);
    const buffer = Buffer.from(await res.arrayBuffer());
    const contentType =
      res.headers.get("content-type")?.split(";")[0]?.trim() || "image/jpeg";
    void fetcher;
    return { buffer, contentType };
  }

  private async allocateSlug(
    headline: string,
    publicationId: string,
  ): Promise<string> {
    const base = slugifyHeadline(headline);
    for (let attempt = 1; attempt <= 20; attempt++) {
      const candidate = nextSlugCandidate(base, attempt);
      const [hit] = await this.db
        .select({ id: stories.id })
        .from(stories)
        .where(
          and(
            eq(stories.publicationId, publicationId),
            eq(stories.slug, candidate),
            isNull(stories.deletedAt),
          ),
        )
        .limit(1);
      if (!hit) return candidate;
    }
    return `${base}-${Date.now()}`;
  }

  private async findBySourceRef(sourceRef: string) {
    // Include soft-deleted rows so re-scrape can restore instead of
    // colliding with UNIQUE(source_name, source_ref) / (publication_id, slug).
    const [row] = await this.db
      .select({
        id: stories.id,
        sourceName: stories.sourceName,
        deletedAt: stories.deletedAt,
      })
      .from(stories)
      .where(
        and(
          eq(stories.sourceName, SOURCE_NAME),
          eq(stories.sourceRef, sourceRef),
        ),
      )
      .limit(1);
    return row ?? null;
  }

  private async resolveSectionId(
    slug: string,
    publicationId: string,
  ): Promise<string | null> {
    const [row] = await this.db
      .select({ id: sections.id })
      .from(sections)
      .where(
        and(eq(sections.publicationId, publicationId), eq(sections.slug, slug)),
      )
      .limit(1);
    return row?.id ?? null;
  }

  private async resolveContentType(publicationId: string) {
    const slug = this.config.get("SYNDICATION_CONTENT_TYPE_SLUG", {
      infer: true,
    });
    const types = await this.contentTypes.list(publicationId);
    const hit = types.find((t) => t.slug === slug);
    if (!hit) {
      throw new Error(
        `Content type slug "${slug}" not found — create it in Admin first`,
      );
    }
    return hit;
  }

  private async finalizeRun(
    runId: string,
    status: string,
    stats: RunStats,
  ) {
    await this.db
      .update(syndicationRuns)
      .set({
        status,
        stats,
        finishedAt: new Date(),
      })
      .where(eq(syndicationRuns.id, runId));
  }

  private async tryAdvisoryLock(): Promise<boolean> {
    const result = await this.db.execute<{ ok: boolean }>(
      sql`SELECT pg_try_advisory_lock(${ADVISORY_LOCK_KEY}) AS ok`,
    );
    const rows = Array.isArray(result)
      ? result
      : ((result as { rows?: { ok: boolean }[] }).rows ?? []);
    return Boolean(rows[0]?.ok);
  }

  private async releaseAdvisoryLock(): Promise<void> {
    await this.db.execute(
      sql`SELECT pg_advisory_unlock(${ADVISORY_LOCK_KEY})`,
    );
  }

  private async maybeRunScheduled() {
    if (!this.config.get("SYNDICATION_ENABLED", { infer: true })) return;
    if (this.running) return;

    const intervalMin = this.config.get("SYNDICATION_INTERVAL_MINUTES", {
      infer: true,
    });
    if (
      this.lastFinishedAt &&
      Date.now() - this.lastFinishedAt.getTime() < intervalMin * 60_000
    ) {
      return;
    }

    // Scheduler needs a system context — skip if we can't resolve a staff user.
    // Manual API runs remain the primary path in local/dev.
    this.logger.log(
      "Scheduled syndication tick skipped without staff context — use POST /syndication/runs",
    );
  }
}
