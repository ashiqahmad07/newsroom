import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { and, eq, max } from "drizzle-orm";
import type { Permission } from "../../common/policy/permissions";
import type { RequestContext } from "../../common/auth/auth.types";
import { DRIZZLE } from "../../database/database.constants";
import type { AppDatabase } from "../../database/database.module";
import {
  contentTypes,
  relatedStories,
  stories,
  storyBylines,
  storyTags,
  storyVersions,
} from "../../database/schema/stories";
import { outbox } from "../../database/schema/publishing";
import {
  workflowStates,
  workflowTransitions,
  workflows,
} from "../../database/schema/workflow";
import type { StorySeo } from "../stories/types/content.types";
import { ContentTypesService } from "../stories/content-types.service";
import { assertValidCustomFields } from "../stories/field-validator";
import type {
  PublishStoryDto,
  RejectStoryDto,
  SubmitStoryDto,
} from "./dto/publishing.dto";
import { StoryNotesService } from "../stories/story-notes.service";

export interface OutboxPayload {
  storyId: string;
  slug: string;
  contentTypeSlug: string;
  contentTypeVersion: number;
  headline: string;
  primarySectionId: string;
  publishedAt: string;
  cacheTags: string[];
  commentsEnabled: boolean;
  changedFields?: string[];
  reason?: string;
  unpublishedAt?: string;
}

@Injectable()
export class PublishingService {
  constructor(
    @Inject(DRIZZLE) private readonly db: AppDatabase,
    private readonly contentTypes: ContentTypesService,
    private readonly storyNotes: StoryNotesService,
  ) {}

  /** draft → review (story.submit) */
  async submit(storyId: string, dto: SubmitStoryDto, ctx: RequestContext) {
    return this.transitionStory(storyId, "review", ctx, {
      requiredPermission: "story.submit",
      checklist: false,
      note: dto.note ?? "submitted for review",
      emitEvent: null,
    });
  }

  /**
   * review → published (story.publish).
   * Writes story update + outbox row in ONE transaction (locked pattern).
   */
  async publish(storyId: string, dto: PublishStoryDto, ctx: RequestContext) {
    return this.transitionStory(storyId, "published", ctx, {
      requiredPermission: "story.publish",
      checklist: true,
      note: dto.note ?? "published",
      emitEvent: "story.published",
      commentsEnabled: this.resolveCommentsEnabled(
        await this.getStoryForPublish(storyId, ctx.publicationId),
        dto.commentsEnabled,
      ),
    });
  }

  private async getStoryForPublish(storyId: string, publicationId: string) {
    const [story] = await this.db
      .select()
      .from(stories)
      .where(
        and(eq(stories.id, storyId), eq(stories.publicationId, publicationId)),
      )
      .limit(1);
    if (!story) throw new NotFoundException("Story not found");
    return story;
  }

  /** published → draft (story.unpublish) */
  async unpublish(storyId: string, dto: SubmitStoryDto, ctx: RequestContext) {
    return this.transitionStory(storyId, "draft", ctx, {
      requiredPermission: "story.unpublish",
      checklist: false,
      note: dto.note ?? "unpublished",
      emitEvent: "story.unpublished",
      reason: dto.note ?? "unpublish",
    });
  }

  /**
   * review → draft (story.edit.any).
   * Required note is stored on a story_versions row + returned in transition.
   */
  async reject(storyId: string, dto: RejectStoryDto, ctx: RequestContext) {
    const note = dto.note.trim();
    if (!note) {
      throw new BadRequestException("Reject note is required");
    }
    const result = await this.transitionStory(storyId, "draft", ctx, {
      requiredPermission: "story.edit.any",
      checklist: false,
      note,
      emitEvent: null,
      expectFrom: "review",
      writeRejectVersion: true,
    });
    await this.storyNotes.createSystemNote(
      storyId,
      ctx.publicationId,
      `Rejected: ${note}`,
      ctx.user.staffUserId,
    );
    return result;
  }

  private async transitionStory(
    storyId: string,
    toSlug: string,
    ctx: RequestContext,
    opts: {
      requiredPermission: Permission;
      checklist: boolean;
      note: string;
      emitEvent: "story.published" | "story.unpublished" | null;
      commentsEnabled?: boolean;
      reason?: string;
      expectFrom?: string;
      writeRejectVersion?: boolean;
    },
  ) {
    if (!ctx.permissions.has(opts.requiredPermission)) {
      throw new ForbiddenException(`Requires ${opts.requiredPermission}`);
    }

    const [story] = await this.db
      .select()
      .from(stories)
      .where(
        and(eq(stories.id, storyId), eq(stories.publicationId, ctx.publicationId)),
      )
      .limit(1);
    if (!story) throw new NotFoundException("Story not found");

    if (opts.expectFrom && story.status !== opts.expectFrom) {
      throw new BadRequestException(
        `Reject requires status '${opts.expectFrom}' (current: '${story.status}')`,
      );
    }

    const transition = await this.findTransition(
      ctx.publicationId,
      story.status,
      toSlug,
    );
    if (!transition) {
      throw new BadRequestException(
        `No workflow transition from '${story.status}' to '${toSlug}'`,
      );
    }
    if (
      transition.requiredPermission &&
      !ctx.permissions.has(transition.requiredPermission as Permission)
    ) {
      throw new ForbiddenException(`Requires ${transition.requiredPermission}`);
    }

    if (opts.checklist) {
      this.assertPublishChecklist(story, transition.guards as Record<string, unknown>);
    }

    // Required custom fields before submit/publish — not on unpublish/reject.
    if (toSlug === "review" || toSlug === "published") {
      const definition = await this.contentTypes.getVersionDefinition(
        story.contentTypeId,
        story.contentTypeVersion,
      );
      assertValidCustomFields(
        definition,
        (story.customFields as Record<string, unknown>) ?? {},
      );
    }

    const now = new Date();
    const [contentType] = await this.db
      .select()
      .from(contentTypes)
      .where(eq(contentTypes.id, story.contentTypeId))
      .limit(1);

    return this.db.transaction(async (tx) => {
      const updateValues: Partial<typeof stories.$inferInsert> = {
        status: toSlug,
        updatedAt: now,
      };

      if (toSlug === "published") {
        updateValues.publishedAt = now;
        if (!story.firstPublishedAt) {
          updateValues.firstPublishedAt = now;
        }
        const commentsEnabled = this.resolveCommentsEnabled(story, opts.commentsEnabled);
        updateValues.seo = {
          ...(story.seo as Record<string, unknown>),
          commentsEnabled,
        };
      }
      if (toSlug === "draft" && story.status === "published") {
        updateValues.publishedAt = null;
      }

      const [updated] = await tx
        .update(stories)
        .set(updateValues)
        .where(eq(stories.id, storyId))
        .returning();

      if (opts.writeRejectVersion && updated) {
        const bylines = await tx
          .select()
          .from(storyBylines)
          .where(eq(storyBylines.storyId, storyId));
        const tags = await tx.select().from(storyTags).where(eq(storyTags.storyId, storyId));
        const related = await tx
          .select()
          .from(relatedStories)
          .where(eq(relatedStories.storyId, storyId));
        const [maxRow] = await tx
          .select({ v: max(storyVersions.version) })
          .from(storyVersions)
          .where(eq(storyVersions.storyId, storyId));
        await tx.insert(storyVersions).values({
          storyId,
          version: (maxRow?.v ?? 0) + 1,
          snapshot: {
            headline: story.headline,
            slug: story.slug,
            status: story.status,
            primarySectionId: story.primarySectionId,
            body: story.body,
            customFields: story.customFields,
            seo: story.seo,
            bylines: bylines.map((b) => ({
              staffId: b.staffId,
              role: b.role,
              position: b.position,
            })),
            tagIds: tags.map((t) => t.tagId),
            relatedStoryIds: related.map((r) => r.relatedStoryId),
          },
          createdBy: ctx.user.staffUserId ?? null,
          note: `rejected: ${opts.note}`,
        });
      }

      let outboxRow: typeof outbox.$inferSelect | null = null;

      if (opts.emitEvent === "story.published" && updated) {
        const seo = updated.seo as StorySeo;
        const commentsEnabled = seo?.commentsEnabled ?? opts.commentsEnabled ?? true;
        const payload: OutboxPayload = {
          storyId: updated.id,
          slug: updated.slug ?? "",
          contentTypeSlug: contentType?.slug ?? "",
          contentTypeVersion: updated.contentTypeVersion,
          headline: updated.headline,
          primarySectionId: updated.primarySectionId ?? "",
          publishedAt: (updated.publishedAt ?? now).toISOString(),
          cacheTags: [
            `story:${updated.id}`,
            ...(updated.slug ? [`story:${updated.slug}`] : []),
            `publication:${updated.publicationId}`,
            ...(updated.primarySectionId
              ? [`section:${updated.primarySectionId}`]
              : []),
            "homepage",
          ],
          commentsEnabled: commentsEnabled,
        };

        const [row] = await tx
          .insert(outbox)
          .values({
            eventType: "story.published",
            eventVersion: 1,
            aggregateType: "story",
            aggregateId: updated.id,
            publicationId: updated.publicationId,
            payload,
          })
          .returning();
        outboxRow = row ?? null;
      }

      if (opts.emitEvent === "story.unpublished" && updated) {
        const payload: OutboxPayload = {
          storyId: updated.id,
          slug: updated.slug ?? "",
          contentTypeSlug: contentType?.slug ?? "",
          contentTypeVersion: updated.contentTypeVersion,
          headline: updated.headline,
          primarySectionId: updated.primarySectionId ?? "",
          publishedAt: now.toISOString(),
          unpublishedAt: now.toISOString(),
          reason: opts.reason ?? "unpublished",
          cacheTags: [
            `story:${updated.id}`,
            ...(updated.slug ? [`story:${updated.slug}`] : []),
            `publication:${updated.publicationId}`,
            "homepage",
          ],
          commentsEnabled: false,
        };

        const [row] = await tx
          .insert(outbox)
          .values({
            eventType: "story.unpublished",
            eventVersion: 1,
            aggregateType: "story",
            aggregateId: updated.id,
            publicationId: updated.publicationId,
            payload,
          })
          .returning();
        outboxRow = row ?? null;
      }

      return {
        story: updated,
        outbox: outboxRow
          ? {
              id: outboxRow.id,
              eventType: outboxRow.eventType,
              publishedAt: outboxRow.publishedAt,
            }
          : null,
        transition: { from: story.status, to: toSlug, note: opts.note },
      };
    });
  }

  private assertPublishChecklist(
    story: typeof stories.$inferSelect,
    guards: Record<string, unknown>,
  ): void {
    if (!guards.requiresChecklist) return;

    const errors: string[] = [];
    if (!story.headline?.trim()) errors.push("headline is required");
    if (!story.slug?.trim()) errors.push("slug is required before publish");
    const body = story.body as { content?: unknown[] };
    if (!body?.content || body.content.length === 0) {
      errors.push("story body must not be empty");
    }
    if (errors.length > 0) {
      throw new BadRequestException({
        message: "Publish checklist failed",
        errors,
      });
    }
  }

  private async findTransition(
    publicationId: string,
    fromSlug: string,
    toSlug: string,
  ) {
    const [wf] = await this.db
      .select()
      .from(workflows)
      .where(
        and(eq(workflows.publicationId, publicationId), eq(workflows.isDefault, true)),
      )
      .limit(1);
    if (!wf) return null;

    const states = await this.db
      .select()
      .from(workflowStates)
      .where(eq(workflowStates.workflowId, wf.id));
    const from = states.find((s) => s.slug === fromSlug);
    const to = states.find((s) => s.slug === toSlug);
    if (!from || !to) return null;

    const [tr] = await this.db
      .select()
      .from(workflowTransitions)
      .where(
        and(
          eq(workflowTransitions.workflowId, wf.id),
          eq(workflowTransitions.fromStateId, from.id),
          eq(workflowTransitions.toStateId, to.id),
        ),
      )
      .limit(1);
    return tr ?? null;
  }

  private resolveCommentsEnabled(
    story: typeof stories.$inferSelect,
    dtoValue?: boolean,
  ): boolean {
    if (dtoValue !== undefined) return dtoValue;
    const seo = story.seo as StorySeo | null;
    if (seo?.commentsEnabled !== undefined) return seo.commentsEnabled;
    return true;
  }
}
