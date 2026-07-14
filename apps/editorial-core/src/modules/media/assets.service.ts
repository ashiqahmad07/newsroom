import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { and, desc, eq, ilike, isNull, or } from "drizzle-orm";
import { createReadStream, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import type { RequestContext } from "../../common/auth/auth.types";
import { DRIZZLE } from "../../database/database.constants";
import type { AppDatabase } from "../../database/database.module";
import { assets } from "../../database/schema/media";
import type { CreateAssetDto, UpdateAssetDto } from "./dto/assets.dto";

export type UploadedBinary = {
  buffer: Buffer;
  size: number;
  mimetype: string;
  originalname: string;
};

const UPLOAD_ROOT = process.env.MEDIA_UPLOAD_DIR ?? join(process.cwd(), "uploads");

@Injectable()
export class AssetsService {
  constructor(@Inject(DRIZZLE) private readonly db: AppDatabase) {
    if (!existsSync(UPLOAD_ROOT)) {
      mkdirSync(UPLOAD_ROOT, { recursive: true });
    }
  }

  list(ctx: RequestContext, q?: string, kind?: string) {
    this.assertRead(ctx);
    const conditions = [
      eq(assets.publicationId, ctx.publicationId),
      isNull(assets.deletedAt),
    ];
    if (kind) conditions.push(eq(assets.kind, kind));
    if (q?.trim()) {
      const pattern = `%${q.trim()}%`;
      conditions.push(
        or(
          ilike(assets.credit, pattern),
          ilike(assets.caption, pattern),
          ilike(assets.altText, pattern),
        )!,
      );
    }
    return this.db
      .select()
      .from(assets)
      .where(and(...conditions))
      .orderBy(desc(assets.createdAt))
      .limit(100);
  }

  async get(id: string, ctx: RequestContext) {
    this.assertRead(ctx);
    const [row] = await this.db
      .select()
      .from(assets)
      .where(
        and(
          eq(assets.id, id),
          eq(assets.publicationId, ctx.publicationId),
          isNull(assets.deletedAt),
        ),
      )
      .limit(1);
    if (!row) throw new NotFoundException("Asset not found");
    return row;
  }

  async create(dto: CreateAssetDto, ctx: RequestContext) {
    this.assertUpload(ctx);
    const id = randomUUID();
    const ext = dto.filename?.includes(".")
      ? dto.filename.slice(dto.filename.lastIndexOf("."))
      : "";
    const storageKey = `${ctx.publicationId}/${id}${ext}`;
    const [row] = await this.db
      .insert(assets)
      .values({
        id,
        publicationId: ctx.publicationId,
        kind: dto.kind,
        storageKey,
        mime: dto.mime ?? null,
        status: "processing",
        createdBy: ctx.user.staffUserId,
      })
      .returning();
    return {
      asset: row,
      uploadPath: `/api/v1/media/assets/${id}/upload`,
    };
  }

  async saveUpload(
    id: string,
    file: UploadedBinary,
    ctx: RequestContext,
  ) {
    this.assertUpload(ctx);
    const asset = await this.get(id, ctx);
    const dest = join(UPLOAD_ROOT, asset.storageKey);
    const dir = join(UPLOAD_ROOT, ctx.publicationId);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    writeFileSync(dest, file.buffer);

    const [updated] = await this.db
      .update(assets)
      .set({
        bytes: file.size,
        mime: file.mimetype || asset.mime,
        status: "processing",
        updatedAt: new Date(),
      })
      .where(eq(assets.id, id))
      .returning();
    return updated;
  }

  readStream(id: string, ctx: RequestContext) {
    return this.get(id, ctx).then((asset) => {
      const path = join(UPLOAD_ROOT, asset.storageKey);
      if (!existsSync(path)) throw new NotFoundException("File not on disk");
      return { stream: createReadStream(path), asset };
    });
  }

  async update(id: string, dto: UpdateAssetDto, ctx: RequestContext) {
    this.assertManage(ctx);
    await this.get(id, ctx);
    const [updated] = await this.db
      .update(assets)
      .set({
        ...(dto.credit !== undefined ? { credit: dto.credit } : {}),
        ...(dto.caption !== undefined ? { caption: dto.caption } : {}),
        ...(dto.altText !== undefined ? { altText: dto.altText } : {}),
        ...(dto.rights !== undefined ? { rights: dto.rights } : {}),
        ...(dto.focalPoint !== undefined ? { focalPoint: dto.focalPoint } : {}),
        updatedAt: new Date(),
      })
      .where(eq(assets.id, id))
      .returning();
    return updated;
  }

  deliveryUrl(asset: typeof assets.$inferSelect): string {
    const base = process.env.CDN_BASE_URL ?? "http://localhost:8081";
    if (asset.cfImagesId) {
      return `${base}/cdn/images/${asset.cfImagesId}`;
    }
    return `${base}/api/v1/media/assets/${asset.id}/file`;
  }

  private assertRead(ctx: RequestContext) {
    if (!ctx.permissions.has("media.upload") && !ctx.permissions.has("media.manage")) {
      throw new ForbiddenException("Requires media.upload");
    }
  }

  private assertUpload(ctx: RequestContext) {
    if (!ctx.permissions.has("media.upload")) {
      throw new ForbiddenException("Requires media.upload");
    }
  }

  private assertManage(ctx: RequestContext) {
    if (!ctx.permissions.has("media.manage")) {
      throw new ForbiddenException("Requires media.manage");
    }
  }
}
