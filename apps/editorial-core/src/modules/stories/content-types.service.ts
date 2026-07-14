import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { and, desc, eq } from "drizzle-orm";
import { DRIZZLE } from "../../database/database.constants";
import type { AppDatabase } from "../../database/database.module";
import {
  contentTypes,
  contentTypeVersions,
} from "../../database/schema/stories";
import type { CreateContentTypeDto, NewContentTypeVersionDto } from "./dto/stories.dto";
import { ExpressionIndexService } from "./expression-index.service";
import type { ContentTypeDefinition } from "./types/content.types";

@Injectable()
export class ContentTypesService {
  constructor(
    @Inject(DRIZZLE) private readonly db: AppDatabase,
    private readonly expressionIndexes: ExpressionIndexService,
  ) {}

  list(publicationId: string) {
    return this.db
      .select()
      .from(contentTypes)
      .where(eq(contentTypes.publicationId, publicationId))
      .orderBy(desc(contentTypes.updatedAt));
  }

  async getById(id: string, publicationId: string) {
    const [row] = await this.db
      .select()
      .from(contentTypes)
      .where(
        and(eq(contentTypes.id, id), eq(contentTypes.publicationId, publicationId)),
      )
      .limit(1);
    if (!row) throw new NotFoundException("Content type not found");
    return row;
  }

  async getWithCurrentVersion(id: string, publicationId: string) {
    const type = await this.getById(id, publicationId);
    const [version] = await this.db
      .select()
      .from(contentTypeVersions)
      .where(
        and(
          eq(contentTypeVersions.contentTypeId, id),
          eq(contentTypeVersions.version, type.currentVersion),
        ),
      )
      .limit(1);
    if (!version) throw new NotFoundException("Content type version not found");
    return { ...type, currentDefinition: version.definition as ContentTypeDefinition };
  }

  async listVersions(contentTypeId: string, publicationId: string) {
    await this.getById(contentTypeId, publicationId);
    return this.db
      .select()
      .from(contentTypeVersions)
      .where(eq(contentTypeVersions.contentTypeId, contentTypeId))
      .orderBy(desc(contentTypeVersions.version));
  }

  async create(dto: CreateContentTypeDto, publicationId: string, createdBy: string | null) {
    const [created] = await this.db
      .insert(contentTypes)
      .values({
        publicationId,
        slug: dto.slug,
        label: dto.label,
        currentVersion: 1,
        status: "active",
      })
      .returning();

    if (!created) throw new ConflictException("Failed to create content type");

    await this.db.insert(contentTypeVersions).values({
      contentTypeId: created.id,
      version: 1,
      definition: dto.definition,
      createdBy,
    });

    await this.expressionIndexes.ensureQueryableIndexes(dto.definition.fields);
    return this.getWithCurrentVersion(created.id, publicationId);
  }

  async createVersion(
    contentTypeId: string,
    dto: NewContentTypeVersionDto,
    publicationId: string,
    createdBy: string | null,
  ) {
    const type = await this.getById(contentTypeId, publicationId);
    const nextVersion = type.currentVersion + 1;

    await this.db.insert(contentTypeVersions).values({
      contentTypeId,
      version: nextVersion,
      definition: dto.definition,
      createdBy,
    });

    const [updated] = await this.db
      .update(contentTypes)
      .set({ currentVersion: nextVersion, updatedAt: new Date() })
      .where(eq(contentTypes.id, contentTypeId))
      .returning();

    await this.expressionIndexes.ensureQueryableIndexes(dto.definition.fields);
    return this.getWithCurrentVersion(updated?.id ?? contentTypeId, publicationId);
  }

  async getVersionDefinition(
    contentTypeId: string,
    version: number,
  ): Promise<ContentTypeDefinition> {
    const [row] = await this.db
      .select()
      .from(contentTypeVersions)
      .where(
        and(
          eq(contentTypeVersions.contentTypeId, contentTypeId),
          eq(contentTypeVersions.version, version),
        ),
      )
      .limit(1);
    if (!row) throw new NotFoundException("Content type version not found");
    return row.definition as ContentTypeDefinition;
  }
}
