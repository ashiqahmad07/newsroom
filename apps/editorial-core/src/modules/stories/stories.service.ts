import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { and, desc, eq, isNull, max } from "drizzle-orm";
import type { RequestContext } from "../../common/auth/auth.types";
import { DRIZZLE } from "../../database/database.constants";
import type { AppDatabase } from "../../database/database.module";
import {
  relatedStories,
  stories,
  storyBylines,
  storyTags,
  storyVersions,
} from "../../database/schema/stories";
import { ContentTypesService } from "./content-types.service";
import type { AutosaveStoryDto, CreateStoryDto } from "./dto/stories.dto";
import { EditLockService } from "./edit-lock.service";
import { assertValidCustomFields } from "./field-validator";
import type { StorySnapshot } from "./types/content.types";

@Injectable()
export class StoriesService {
  constructor(
    @Inject(DRIZZLE) private readonly db: AppDatabase,
    private readonly contentTypes: ContentTypesService,
    private readonly editLocks: EditLockService,
  ) {}

  list(publicationId: string, status?: string, sourceName?: string) {
    const conditions = [
      eq(stories.publicationId, publicationId),
      isNull(stories.deletedAt),
    ];
    if (status) {
      conditions.push(eq(stories.status, status));
    }
    if (sourceName) {
      conditions.push(eq(stories.sourceName, sourceName));
    }
    return this.db
      .select()
      .from(stories)
      .where(and(...conditions))
      .orderBy(desc(stories.updatedAt));
  }

  async getById(id: string, publicationId: string) {
    const [row] = await this.db
      .select()
      .from(stories)
      .where(
        and(
          eq(stories.id, id),
          eq(stories.publicationId, publicationId),
          isNull(stories.deletedAt),
        ),
      )
      .limit(1);
    if (!row) throw new NotFoundException("Story not found");
    return row;
  }

  async getDetail(id: string, publicationId: string) {
    const story = await this.getById(id, publicationId);
    const [bylines, tags, related, lock, presence, versions] = await Promise.all([
      this.db.select().from(storyBylines).where(eq(storyBylines.storyId, id)),
      this.db.select().from(storyTags).where(eq(storyTags.storyId, id)),
      this.db
        .select()
        .from(relatedStories)
        .where(eq(relatedStories.storyId, id))
        .orderBy(relatedStories.position),
      this.editLocks.getLock(id),
      this.editLocks.getPresence(id),
      this.listVersions(id),
    ]);

    const definition = await this.contentTypes.getVersionDefinition(
      story.contentTypeId,
      story.contentTypeVersion,
    );

    return {
      story,
      definition,
      bylines,
      tagIds: tags.map((t) => t.tagId),
      relatedStoryIds: related.map((r) => r.relatedStoryId),
      lock,
      presence,
      versions,
    };
  }

  async create(dto: CreateStoryDto, ctx: RequestContext) {
    const type = await this.contentTypes.getById(dto.contentTypeId, ctx.publicationId);
    const [created] = await this.db
      .insert(stories)
      .values({
        publicationId: ctx.publicationId,
        contentTypeId: type.id,
        contentTypeVersion: type.currentVersion,
        headline: dto.headline ?? "",
        status: "draft",
        createdBy: ctx.user.staffUserId,
        body: { type: "doc", content: [] },
        customFields: {},
        seo: {},
      })
      .returning();

    if (!created) throw new NotFoundException("Failed to create story");
    await this.saveVersionSnapshot(created.id, ctx.user.staffUserId, "created");
    return created;
  }

  async autosave(id: string, dto: AutosaveStoryDto, ctx: RequestContext) {
    const story = await this.getById(id, ctx.publicationId);
    this.assertCanEdit(story, ctx);

    if (ctx.user.staffUserId) {
      await this.editLocks.assertLockHolder(id, ctx.user.staffUserId);
      await this.editLocks.refreshLock(
        id,
        ctx.user.staffUserId,
        ctx.user.displayName,
      );
    }

    const definition = await this.contentTypes.getVersionDefinition(
      story.contentTypeId,
      story.contentTypeVersion,
    );

    if (dto.customFields) {
      // Drafts may omit required fields; enforce types/unknown keys only.
      // Full required checks run on submit/publish.
      assertValidCustomFields(definition, dto.customFields, {
        requireRequired: false,
      });
    }

    const [updated] = await this.db
      .update(stories)
      .set({
        headline: dto.headline ?? story.headline,
        slug: dto.slug !== undefined ? dto.slug || null : story.slug,
        body: dto.body ?? story.body,
        customFields: dto.customFields ?? story.customFields,
        seo: dto.seo ?? story.seo,
        primarySectionId:
          dto.primarySectionId !== undefined
            ? dto.primarySectionId
            : story.primarySectionId,
        updatedAt: new Date(),
      })
      .where(eq(stories.id, id))
      .returning();

    if (dto.bylines) {
      await this.db.delete(storyBylines).where(eq(storyBylines.storyId, id));
      if (dto.bylines.length > 0) {
        await this.db.insert(storyBylines).values(
          dto.bylines.map((b, i) => ({
            storyId: id,
            staffId: b.staffId,
            role: b.role ?? "author",
            position: b.position ?? i,
          })),
        );
      }
    }

    if (dto.tagIds) {
      await this.db.delete(storyTags).where(eq(storyTags.storyId, id));
      if (dto.tagIds.length > 0) {
        await this.db.insert(storyTags).values(
          dto.tagIds.map((tagId) => ({ storyId: id, tagId })),
        );
      }
    }

    if (dto.relatedStoryIds) {
      await this.db.delete(relatedStories).where(eq(relatedStories.storyId, id));
      if (dto.relatedStoryIds.length > 0) {
        await this.db.insert(relatedStories).values(
          dto.relatedStoryIds.map((relatedStoryId, position) => ({
            storyId: id,
            relatedStoryId,
            position,
          })),
        );
      }
    }

    await this.saveVersionSnapshot(id, ctx.user.staffUserId, dto.versionNote ?? "autosave");
    return updated;
  }

  async acquireLock(id: string, ctx: RequestContext) {
    await this.getById(id, ctx.publicationId);
    if (!ctx.user.staffUserId) {
      throw new ForbiddenException("Staff profile required");
    }
    return this.editLocks.acquireLock(id, ctx.user.staffUserId, ctx.user.displayName);
  }

  async releaseLock(id: string, ctx: RequestContext) {
    if (!ctx.user.staffUserId) return { released: false };
    await this.editLocks.releaseLock(id, ctx.user.staffUserId);
    return { released: true };
  }

  async listVersions(storyId: string) {
    return this.db
      .select({
        id: storyVersions.id,
        version: storyVersions.version,
        createdBy: storyVersions.createdBy,
        note: storyVersions.note,
        createdAt: storyVersions.createdAt,
      })
      .from(storyVersions)
      .where(eq(storyVersions.storyId, storyId))
      .orderBy(desc(storyVersions.version));
  }

  async getVersion(storyId: string, version: number) {
    const [row] = await this.db
      .select()
      .from(storyVersions)
      .where(
        and(eq(storyVersions.storyId, storyId), eq(storyVersions.version, version)),
      )
      .limit(1);
    if (!row) throw new NotFoundException("Story version not found");
    return row;
  }

  async rollback(storyId: string, version: number, ctx: RequestContext) {
    const story = await this.getById(storyId, ctx.publicationId);
    this.assertCanEdit(story, ctx);
    const historical = await this.getVersion(storyId, version);
    const snapshot = historical.snapshot as StorySnapshot;

    const [updated] = await this.db
      .update(stories)
      .set({
        headline: snapshot.headline,
        slug: snapshot.slug,
        status: snapshot.status,
        primarySectionId: snapshot.primarySectionId,
        body: snapshot.body,
        customFields: snapshot.customFields,
        seo: snapshot.seo,
        updatedAt: new Date(),
      })
      .where(eq(stories.id, storyId))
      .returning();

    await this.replaceAssociations(storyId, snapshot);
    await this.saveVersionSnapshot(storyId, ctx.user.staffUserId, `rollback to v${version}`);
    return updated;
  }

  async softDelete(storyId: string, ctx: RequestContext) {
    const story = await this.getById(storyId, ctx.publicationId);
    const now = new Date();

    const [deleted] = await this.db
      .update(stories)
      .set({
        deletedAt: now,
        updatedAt: now,
      })
      .where(eq(stories.id, storyId))
      .returning({
        id: stories.id,
      });

    if (!deleted) {
      throw new NotFoundException("Story not found");
    }

    await this.editLocks.releaseAll(storyId);

    return {
      id: deleted.id,
      deleted: true,
      previousStatus: story.status,
    };
  }

  async bulkDelete(ids: string[], ctx: RequestContext) {
    const stats = {
      deleted: 0,
      failed: 0,
      errors: [] as { id: string; error: string }[],
    };

    for (const id of ids) {
      try {
        await this.softDelete(id, ctx);
        stats.deleted++;
      } catch (err) {
        stats.failed++;
        stats.errors.push({
          id,
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }

    return stats;
  }

  private async replaceAssociations(storyId: string, snapshot: StorySnapshot) {
    await this.db.delete(storyBylines).where(eq(storyBylines.storyId, storyId));
    if (snapshot.bylines.length > 0) {
      await this.db.insert(storyBylines).values(
        snapshot.bylines.map((b) => ({
          storyId,
          staffId: b.staffId,
          role: b.role,
          position: b.position,
        })),
      );
    }

    await this.db.delete(storyTags).where(eq(storyTags.storyId, storyId));
    if (snapshot.tagIds.length > 0) {
      await this.db.insert(storyTags).values(
        snapshot.tagIds.map((tagId) => ({ storyId, tagId })),
      );
    }

    await this.db.delete(relatedStories).where(eq(relatedStories.storyId, storyId));
    if (snapshot.relatedStoryIds.length > 0) {
      await this.db.insert(relatedStories).values(
        snapshot.relatedStoryIds.map((relatedStoryId, position) => ({
          storyId,
          relatedStoryId,
          position,
        })),
      );
    }
  }

  private async saveVersionSnapshot(
    storyId: string,
    createdBy: string | null,
    note: string,
  ): Promise<void> {
    const [story] = await this.db.select().from(stories).where(eq(stories.id, storyId)).limit(1);
    if (!story) return;

    const bylines = await this.db
      .select()
      .from(storyBylines)
      .where(eq(storyBylines.storyId, storyId));
    const tags = await this.db.select().from(storyTags).where(eq(storyTags.storyId, storyId));
    const related = await this.db
      .select()
      .from(relatedStories)
      .where(eq(relatedStories.storyId, storyId));

    const snapshot: StorySnapshot = {
      headline: story.headline,
      slug: story.slug,
      status: story.status,
      primarySectionId: story.primarySectionId,
      body: story.body as Record<string, unknown>,
      customFields: story.customFields as Record<string, unknown>,
      seo: story.seo as Record<string, unknown>,
      bylines: bylines.map((b) => ({
        staffId: b.staffId,
        role: b.role,
        position: b.position,
      })),
      tagIds: tags.map((t) => t.tagId),
      relatedStoryIds: related.map((r) => r.relatedStoryId),
    };

    const [maxRow] = await this.db
      .select({ v: max(storyVersions.version) })
      .from(storyVersions)
      .where(eq(storyVersions.storyId, storyId));

    const nextVersion = (maxRow?.v ?? 0) + 1;
    await this.db.insert(storyVersions).values({
      storyId,
      version: nextVersion,
      snapshot,
      createdBy,
      note,
    });
  }

  private assertCanEdit(
    story: typeof stories.$inferSelect,
    ctx: RequestContext,
  ): void {
    if (ctx.permissions.has("story.edit.any")) return;
    if (
      ctx.permissions.has("story.edit.own") &&
      story.createdBy === ctx.user.staffUserId
    ) {
      return;
    }
    throw new ForbiddenException("Cannot edit this story");
  }
}
