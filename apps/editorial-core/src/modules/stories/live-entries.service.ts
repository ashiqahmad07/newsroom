import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { and, desc, eq, ne } from "drizzle-orm";
import type { RequestContext } from "../../common/auth/auth.types";
import { DRIZZLE } from "../../database/database.constants";
import type { AppDatabase } from "../../database/database.module";
import { outbox } from "../../database/schema/publishing";
import { liveEntries, stories } from "../../database/schema/stories";
import { EditLockService } from "./edit-lock.service";
import type {
  CreateLiveEntryDto,
  UpdateLiveEntryDto,
} from "./dto/live-entries.dto";

@Injectable()
export class LiveEntriesService {
  constructor(
    @Inject(DRIZZLE) private readonly db: AppDatabase,
    private readonly locks: EditLockService,
  ) {}

  async list(storyId: string, ctx: RequestContext) {
    await this.assertStory(storyId, ctx);
    return this.db
      .select()
      .from(liveEntries)
      .where(
        and(
          eq(liveEntries.storyId, storyId),
          eq(liveEntries.publicationId, ctx.publicationId),
          ne(liveEntries.status, "deleted"),
        ),
      )
      .orderBy(desc(liveEntries.createdAt));
  }

  async create(storyId: string, dto: CreateLiveEntryDto, ctx: RequestContext) {
    if (!ctx.permissions.has("liveblog.write")) {
      throw new ForbiddenException("Requires liveblog.write");
    }
    const story = await this.assertStory(storyId, ctx);
    const publish = dto.publish !== false;
    const now = new Date();

    return this.db.transaction(async (tx) => {
      const [entry] = await tx
        .insert(liveEntries)
        .values({
          storyId,
          publicationId: ctx.publicationId,
          body: dto.body,
          pinned: dto.pinned ?? false,
          keyEvent: dto.keyEvent ?? false,
          status: publish ? "published" : "draft",
          authorId: ctx.user.staffUserId,
          publishedAt: publish ? now : null,
        })
        .returning();

      if (!entry) throw new Error("failed to insert live entry");

      let outboxRow: typeof outbox.$inferSelect | null = null;
      if (publish) {
        const [row] = await tx
          .insert(outbox)
          .values({
            eventType: "live_entry.published",
            eventVersion: 1,
            aggregateType: "story",
            aggregateId: storyId,
            publicationId: ctx.publicationId,
            payload: {
              storyId,
              entryId: entry.id,
              seq: entry.seq,
              pinned: entry.pinned,
              keyEvent: entry.keyEvent,
              publishedAt: now.toISOString(),
              cacheTags: [
                `story:${storyId}`,
                `live:${storyId}`,
                `publication:${ctx.publicationId}`,
              ],
              slug: story.slug ?? "",
            },
          })
          .returning();
        outboxRow = row ?? null;
      }

      await this.locks.touchLivePresence(
        storyId,
        ctx.user.staffUserId ?? "unknown",
        ctx.user.displayName,
      );

      return { entry, outbox: outboxRow ? { id: outboxRow.id } : null };
    });
  }

  async update(
    storyId: string,
    entryId: string,
    dto: UpdateLiveEntryDto,
    ctx: RequestContext,
  ) {
    if (!ctx.permissions.has("liveblog.write")) {
      throw new ForbiddenException("Requires liveblog.write");
    }
    const story = await this.assertStory(storyId, ctx);

    const [existing] = await this.db
      .select()
      .from(liveEntries)
      .where(
        and(
          eq(liveEntries.id, entryId),
          eq(liveEntries.storyId, storyId),
          eq(liveEntries.publicationId, ctx.publicationId),
        ),
      )
      .limit(1);
    if (!existing || existing.status === "deleted") {
      throw new NotFoundException("Live entry not found");
    }

    const now = new Date();
    const becomingPublished =
      dto.status === "published" && existing.status !== "published";
    const wasPublished = existing.status === "published";

    return this.db.transaction(async (tx) => {
      const [updated] = await tx
        .update(liveEntries)
        .set({
          ...(dto.body !== undefined ? { body: dto.body } : {}),
          ...(dto.pinned !== undefined ? { pinned: dto.pinned } : {}),
          ...(dto.keyEvent !== undefined ? { keyEvent: dto.keyEvent } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          ...(becomingPublished
            ? { publishedAt: now, status: "published" }
            : {}),
          updatedAt: now,
        })
        .where(eq(liveEntries.id, entryId))
        .returning();

      let outboxRow: typeof outbox.$inferSelect | null = null;
      if (becomingPublished && updated) {
        const [row] = await tx
          .insert(outbox)
          .values({
            eventType: "live_entry.published",
            eventVersion: 1,
            aggregateType: "story",
            aggregateId: storyId,
            publicationId: ctx.publicationId,
            payload: {
              storyId,
              entryId: updated.id,
              seq: updated.seq,
              pinned: updated.pinned,
              keyEvent: updated.keyEvent,
              publishedAt: now.toISOString(),
              cacheTags: [
                `story:${storyId}`,
                `live:${storyId}`,
                `publication:${ctx.publicationId}`,
              ],
              slug: story.slug ?? "",
            },
          })
          .returning();
        outboxRow = row ?? null;
      } else if (
        wasPublished &&
        updated &&
        (dto.body !== undefined ||
          dto.pinned !== undefined ||
          dto.keyEvent !== undefined ||
          dto.status === "deleted")
      ) {
        // Mute: purge tags so readers refresh; no separate Updated event in Phase 6.
        const [row] = await tx
          .insert(outbox)
          .values({
            eventType: "live_entry.published",
            eventVersion: 1,
            aggregateType: "story",
            aggregateId: storyId,
            publicationId: ctx.publicationId,
            payload: {
              storyId,
              entryId: updated.id,
              seq: updated.seq,
              pinned: updated.pinned,
              keyEvent: updated.keyEvent,
              publishedAt: (updated.publishedAt ?? now).toISOString(),
              cacheTags: [
                `story:${storyId}`,
                `live:${storyId}`,
                `publication:${ctx.publicationId}`,
              ],
              slug: story.slug ?? "",
              deleted: dto.status === "deleted",
            },
          })
          .returning();
        outboxRow = row ?? null;
      }

      return { entry: updated, outbox: outboxRow ? { id: outboxRow.id } : null };
    });
  }

  async softDelete(storyId: string, entryId: string, ctx: RequestContext) {
    return this.update(storyId, entryId, { status: "deleted" }, ctx);
  }

  async presence(storyId: string, ctx: RequestContext) {
    await this.assertStory(storyId, ctx);
    await this.locks.touchLivePresence(
      storyId,
      ctx.user.staffUserId ?? "unknown",
      ctx.user.displayName,
    );
    return this.locks.getLivePresence(storyId);
  }

  private async assertStory(storyId: string, ctx: RequestContext) {
    const [story] = await this.db
      .select()
      .from(stories)
      .where(
        and(
          eq(stories.id, storyId),
          eq(stories.publicationId, ctx.publicationId),
        ),
      )
      .limit(1);
    if (!story) throw new NotFoundException("Story not found");
    return story;
  }
}
