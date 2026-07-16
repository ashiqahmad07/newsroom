import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { and, asc, eq, isNull } from "drizzle-orm";
import type { RequestContext } from "../../common/auth/auth.types";
import { DRIZZLE } from "../../database/database.constants";
import type { AppDatabase } from "../../database/database.module";
import { stories, storyNotes } from "../../database/schema/stories";
import { users } from "../../database/schema/staff";
import type { CreateStoryNoteDto, UpdateStoryNoteDto } from "./dto/story-notes.dto";

@Injectable()
export class StoryNotesService {
  constructor(@Inject(DRIZZLE) private readonly db: AppDatabase) {}

  async list(storyId: string, ctx: RequestContext) {
    await this.assertStoryAccess(storyId, ctx);
    const rows = await this.db
      .select({
        id: storyNotes.id,
        storyId: storyNotes.storyId,
        parentId: storyNotes.parentId,
        body: storyNotes.body,
        authorId: storyNotes.authorId,
        createdAt: storyNotes.createdAt,
        updatedAt: storyNotes.updatedAt,
        authorName: users.displayName,
      })
      .from(storyNotes)
      .leftJoin(users, eq(storyNotes.authorId, users.id))
      .where(
        and(
          eq(storyNotes.storyId, storyId),
          eq(storyNotes.publicationId, ctx.publicationId),
          isNull(storyNotes.deletedAt),
        ),
      )
      .orderBy(asc(storyNotes.createdAt));

    return rows.map((r) => ({
      id: r.id,
      storyId: r.storyId,
      parentId: r.parentId,
      body: r.body,
      authorId: r.authorId,
      authorName: r.authorName ?? "Staff",
      createdAt: r.createdAt,
      updatedAt: r.updatedAt,
    }));
  }

  async create(storyId: string, dto: CreateStoryNoteDto, ctx: RequestContext) {
    const story = await this.assertStoryAccess(storyId, ctx);
    if (dto.parentId) {
      const [parent] = await this.db
        .select()
        .from(storyNotes)
        .where(
          and(
            eq(storyNotes.id, dto.parentId),
            eq(storyNotes.storyId, storyId),
            isNull(storyNotes.deletedAt),
          ),
        )
        .limit(1);
      if (!parent) throw new NotFoundException("Parent note not found");
    }

    const [created] = await this.db
      .insert(storyNotes)
      .values({
        storyId,
        publicationId: story.publicationId,
        parentId: dto.parentId ?? null,
        body: dto.body.trim(),
        authorId: ctx.user.staffUserId,
      })
      .returning();

    if (!created) throw new NotFoundException("Failed to create note");
    const notes = await this.list(storyId, ctx);
    return notes.find((n) => n.id === created.id) ?? created;
  }

  /** Used by reject flow — inserts a root note without duplicate access checks. */
  async createSystemNote(
    storyId: string,
    publicationId: string,
    body: string,
    authorId: string | null,
  ) {
    const [created] = await this.db
      .insert(storyNotes)
      .values({
        storyId,
        publicationId,
        parentId: null,
        body: body.trim(),
        authorId,
      })
      .returning();
    return created;
  }

  async update(
    storyId: string,
    noteId: string,
    dto: UpdateStoryNoteDto,
    ctx: RequestContext,
  ) {
    await this.assertStoryAccess(storyId, ctx);
    const note = await this.getNote(storyId, noteId, ctx.publicationId);
    if (
      note.authorId !== ctx.user.staffUserId &&
      !ctx.permissions.has("story.edit.any")
    ) {
      throw new ForbiddenException("Cannot edit another author's note");
    }

    const [updated] = await this.db
      .update(storyNotes)
      .set({ body: dto.body.trim(), updatedAt: new Date() })
      .where(eq(storyNotes.id, noteId))
      .returning();
    return updated;
  }

  async softDelete(storyId: string, noteId: string, ctx: RequestContext) {
    await this.assertStoryAccess(storyId, ctx);
    const note = await this.getNote(storyId, noteId, ctx.publicationId);
    if (
      note.authorId !== ctx.user.staffUserId &&
      !ctx.permissions.has("story.edit.any")
    ) {
      throw new ForbiddenException("Cannot delete another author's note");
    }

    await this.db
      .update(storyNotes)
      .set({ deletedAt: new Date(), updatedAt: new Date() })
      .where(eq(storyNotes.id, noteId));
    return { id: noteId, deleted: true };
  }

  private async getNote(storyId: string, noteId: string, publicationId: string) {
    const [note] = await this.db
      .select()
      .from(storyNotes)
      .where(
        and(
          eq(storyNotes.id, noteId),
          eq(storyNotes.storyId, storyId),
          eq(storyNotes.publicationId, publicationId),
          isNull(storyNotes.deletedAt),
        ),
      )
      .limit(1);
    if (!note) throw new NotFoundException("Note not found");
    return note;
  }

  private async assertStoryAccess(storyId: string, ctx: RequestContext) {
    const [story] = await this.db
      .select()
      .from(stories)
      .where(
        and(eq(stories.id, storyId), eq(stories.publicationId, ctx.publicationId)),
      )
      .limit(1);
    if (!story) throw new NotFoundException("Story not found");
    if (ctx.permissions.has("story.edit.any")) return story;
    if (
      ctx.permissions.has("story.edit.own") &&
      story.createdBy === ctx.user.staffUserId
    ) {
      return story;
    }
    // Editors reviewing others' stories still need notes
    if (ctx.permissions.has("story.publish") || ctx.permissions.has("story.submit")) {
      return story;
    }
    throw new ForbiddenException("Cannot access notes for this story");
  }
}
