import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { and, asc, eq } from "drizzle-orm";
import type { RequestContext } from "../../common/auth/auth.types";
import { DRIZZLE } from "../../database/database.constants";
import type { AppDatabase } from "../../database/database.module";
import { collections } from "../../database/schema/curation";
import { sections } from "../../database/schema/taxonomy";
import type { CreateSectionDto, UpdateSectionDto } from "./dto/sections.dto";

@Injectable()
export class SectionsService {
  constructor(@Inject(DRIZZLE) private readonly db: AppDatabase) {}

  list(ctx: RequestContext) {
    this.assertRead(ctx);
    return this.db
      .select()
      .from(sections)
      .where(eq(sections.publicationId, ctx.publicationId))
      .orderBy(asc(sections.position), asc(sections.name));
  }

  async get(id: string, ctx: RequestContext) {
    this.assertManage(ctx);
    const [row] = await this.db
      .select()
      .from(sections)
      .where(
        and(eq(sections.id, id), eq(sections.publicationId, ctx.publicationId)),
      )
      .limit(1);
    if (!row) throw new NotFoundException("Section not found");
    return row;
  }

  /**
   * Create section + auto-create landing collection (Quintype pattern).
   * landing_collection slug: `section-{slug}`
   */
  async create(dto: CreateSectionDto, ctx: RequestContext) {
    this.assertManage(ctx);
    const landingSlug = `section-${dto.slug.trim()}`;

    return this.db.transaction(async (tx) => {
      const [section] = await tx
        .insert(sections)
        .values({
          publicationId: ctx.publicationId,
          slug: dto.slug.trim(),
          name: dto.name.trim(),
          description: dto.description ?? null,
          parentId: dto.parentId ?? null,
        })
        .returning();

      if (!section) {
        throw new NotFoundException("Failed to create section");
      }

      const [existingLanding] = await tx
        .select()
        .from(collections)
        .where(
          and(
            eq(collections.publicationId, ctx.publicationId),
            eq(collections.slug, landingSlug),
          ),
        )
        .limit(1);

      let landingId = existingLanding?.id;
      if (!landingId) {
        const [created] = await tx
          .insert(collections)
          .values({
            publicationId: ctx.publicationId,
            slug: landingSlug,
            name: `${dto.name.trim()} front`,
            type: "automated",
            rules: {
              sectionId: section.id,
              sort: "publishedAt",
              limit: 24,
            },
            metadata: { source: "section-landing", sectionSlug: dto.slug },
          })
          .returning();
        landingId = created?.id;
      }

      const [linked] = await tx
        .update(sections)
        .set({ landingCollectionId: landingId ?? null })
        .where(eq(sections.id, section.id))
        .returning();

      return { section: linked ?? section, landingCollectionId: landingId };
    });
  }

  async update(id: string, dto: UpdateSectionDto, ctx: RequestContext) {
    this.assertManage(ctx);
    await this.get(id, ctx);
    const [updated] = await this.db
      .update(sections)
      .set({
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        updatedAt: new Date(),
      })
      .where(eq(sections.id, id))
      .returning();
    return updated;
  }

  private assertRead(ctx: RequestContext) {
    if (
      !ctx.permissions.has("taxonomy.manage") &&
      !ctx.permissions.has("collection.edit")
    ) {
      throw new ForbiddenException("Requires taxonomy.manage or collection.edit");
    }
  }

  private assertManage(ctx: RequestContext) {
    if (!ctx.permissions.has("taxonomy.manage")) {
      throw new ForbiddenException("Requires taxonomy.manage");
    }
  }
}
