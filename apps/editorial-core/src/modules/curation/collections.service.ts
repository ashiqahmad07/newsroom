import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { and, desc, eq, isNull } from "drizzle-orm";
import type { RequestContext } from "../../common/auth/auth.types";
import { DRIZZLE } from "../../database/database.constants";
import type { AppDatabase } from "../../database/database.module";
import { collectionItems } from "../../database/schema/collection-items";
import { collections } from "../../database/schema/curation";
import { outbox } from "../../database/schema/publishing";
import { stories } from "../../database/schema/stories";
import type {
  CreateCollectionDto,
  ReplaceCollectionItemsDto,
  UpdateCollectionDto,
} from "./dto/collections.dto";

@Injectable()
export class CollectionsService {
  constructor(@Inject(DRIZZLE) private readonly db: AppDatabase) {}

  list(ctx: RequestContext) {
    return this.db
      .select()
      .from(collections)
      .where(eq(collections.publicationId, ctx.publicationId))
      .orderBy(desc(collections.updatedAt));
  }

  async get(id: string, ctx: RequestContext) {
    const col = await this.findCollection(id, ctx.publicationId);
    const items = await this.db
      .select()
      .from(collectionItems)
      .where(eq(collectionItems.collectionId, id))
      .orderBy(collectionItems.position);
    return { collection: col, items };
  }

  async create(dto: CreateCollectionDto, ctx: RequestContext) {
    this.assertEdit(ctx);
    const [row] = await this.db
      .insert(collections)
      .values({
        publicationId: ctx.publicationId,
        slug: dto.slug.trim(),
        name: dto.name.trim(),
        type: dto.type ?? "manual",
        rules: dto.rules ?? null,
        metadata: dto.metadata ?? {},
      })
      .returning();
    return row;
  }

  async update(id: string, dto: UpdateCollectionDto, ctx: RequestContext) {
    this.assertEdit(ctx);
    await this.findCollection(id, ctx.publicationId);
    const now = new Date();

    return this.db.transaction(async (tx) => {
      const [updated] = await tx
        .update(collections)
        .set({
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.type !== undefined ? { type: dto.type } : {}),
          ...(dto.rules !== undefined ? { rules: dto.rules } : {}),
          ...(dto.metadata !== undefined ? { metadata: dto.metadata } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
          updatedAt: now,
        })
        .where(eq(collections.id, id))
        .returning();

      const outboxRow = await this.insertOutbox(tx, updated!, now);
      return { collection: updated, outbox: outboxRow };
    });
  }

  async replaceItems(
    id: string,
    dto: ReplaceCollectionItemsDto,
    ctx: RequestContext,
  ) {
    this.assertEdit(ctx);
    const col = await this.findCollection(id, ctx.publicationId);
    if (col.type === "automated") {
      throw new BadRequestException(
        "Automated collections are filled by rules — edit rules instead of items",
      );
    }

    for (let i = 0; i < dto.items.length; i++) {
      const item = dto.items[i]!;
      if (item.itemType === "story" && !item.storyId) {
        throw new BadRequestException(`Item ${i}: storyId required`);
      }
      if (item.itemType === "collection" && !item.childCollectionId) {
        throw new BadRequestException(`Item ${i}: childCollectionId required`);
      }
      if (item.itemType === "collection" && item.childCollectionId) {
        await this.assertNoCycle(id, item.childCollectionId);
      }
    }

    const now = new Date();
    return this.db.transaction(async (tx) => {
      await tx.delete(collectionItems).where(eq(collectionItems.collectionId, id));

      const inserted = [];
      for (let position = 0; position < dto.items.length; position++) {
        const item = dto.items[position]!;
        const [row] = await tx
          .insert(collectionItems)
          .values({
            collectionId: id,
            position,
            itemType: item.itemType,
            storyId: item.itemType === "story" ? item.storyId! : null,
            childCollectionId:
              item.itemType === "collection" ? item.childCollectionId! : null,
            associatedMetadata: item.associatedMetadata ?? {},
          })
          .returning();
        inserted.push(row);
      }

      const [updatedCol] = await tx
        .update(collections)
        .set({ updatedAt: now })
        .where(eq(collections.id, id))
        .returning();

      const outboxRow = await this.insertOutbox(tx, updatedCol!, now);
      return { collection: updatedCol, items: inserted, outbox: outboxRow };
    });
  }

  /** Published story teasers for the curation story picker. */
  async pickerStories(ctx: RequestContext, limit = 50) {
    this.assertEdit(ctx);
    return this.db
      .select({
        id: stories.id,
        headline: stories.headline,
        slug: stories.slug,
        publishedAt: stories.publishedAt,
        status: stories.status,
      })
      .from(stories)
      .where(
        and(
          eq(stories.publicationId, ctx.publicationId),
          eq(stories.status, "published"),
          isNull(stories.deletedAt),
        ),
      )
      .orderBy(desc(stories.publishedAt))
      .limit(limit);
  }

  private async findCollection(id: string, publicationId: string) {
    const [col] = await this.db
      .select()
      .from(collections)
      .where(
        and(eq(collections.id, id), eq(collections.publicationId, publicationId)),
      )
      .limit(1);
    if (!col) throw new NotFoundException("Collection not found");
    return col;
  }

  private assertEdit(ctx: RequestContext) {
    if (!ctx.permissions.has("collection.edit")) {
      throw new ForbiddenException("Requires collection.edit");
    }
  }

  private async assertNoCycle(parentId: string, childId: string) {
    if (parentId === childId) {
      throw new BadRequestException("A collection cannot contain itself");
    }
    const stack = [childId];
    const seen = new Set<string>();
    while (stack.length > 0) {
      const current = stack.pop()!;
      if (current === parentId) {
        throw new BadRequestException("Cycle detected in nested collections");
      }
      if (seen.has(current)) continue;
      seen.add(current);
      const children = await this.db
        .select({ childId: collectionItems.childCollectionId })
        .from(collectionItems)
        .where(
          and(
            eq(collectionItems.collectionId, current),
            eq(collectionItems.itemType, "collection"),
          ),
        );
      for (const row of children) {
        if (row.childId) stack.push(row.childId);
      }
    }
  }

  private async insertOutbox(
    tx: {
      insert: AppDatabase["insert"];
    },
    col: typeof collections.$inferSelect,
    now: Date,
  ) {
    const cacheTags = [
      `collection:${col.id}`,
      `collection:${col.slug}`,
      `publication:${col.publicationId}`,
      ...(col.slug === "home" ? ["homepage"] : []),
    ];
    const [row] = await tx
      .insert(outbox)
      .values({
        eventType: "collection.updated",
        eventVersion: 1,
        aggregateType: "collection",
        aggregateId: col.id,
        publicationId: col.publicationId,
        payload: {
          collectionId: col.id,
          slug: col.slug,
          updatedAt: now.toISOString(),
          cacheTags,
        },
      })
      .returning();
    return row ? { id: row.id, eventType: row.eventType } : null;
  }
}
