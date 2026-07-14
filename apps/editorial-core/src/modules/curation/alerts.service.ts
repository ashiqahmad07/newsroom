import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { and, desc, eq, inArray } from "drizzle-orm";
import type { RequestContext } from "../../common/auth/auth.types";
import { DRIZZLE } from "../../database/database.constants";
import type { AppDatabase } from "../../database/database.module";
import { alerts } from "../../database/schema/curation";
import { outbox } from "../../database/schema/publishing";
import type {
  CreateAlertDto,
  SendAlertDto,
  UpdateAlertDto,
} from "./dto/alerts.dto";

@Injectable()
export class AlertsService {
  constructor(@Inject(DRIZZLE) private readonly db: AppDatabase) {}

  async list(ctx: RequestContext) {
    return this.db
      .select()
      .from(alerts)
      .where(eq(alerts.publicationId, ctx.publicationId))
      .orderBy(desc(alerts.createdAt))
      .limit(100);
  }

  async get(id: string, ctx: RequestContext) {
    const [row] = await this.db
      .select()
      .from(alerts)
      .where(
        and(eq(alerts.id, id), eq(alerts.publicationId, ctx.publicationId)),
      )
      .limit(1);
    if (!row) throw new NotFoundException("Alert not found");
    return row;
  }

  async create(dto: CreateAlertDto, ctx: RequestContext) {
    if (!ctx.permissions.has("alert.create")) {
      throw new ForbiddenException("Requires alert.create");
    }
    const [row] = await this.db
      .insert(alerts)
      .values({
        publicationId: ctx.publicationId,
        headline: dto.headline.trim(),
        level: dto.level,
        url: dto.url?.trim() || null,
        status: "draft",
        expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null,
        createdBy: ctx.user.staffUserId,
      })
      .returning();
    return row;
  }

  async update(id: string, dto: UpdateAlertDto, ctx: RequestContext) {
    if (!ctx.permissions.has("alert.create")) {
      throw new ForbiddenException("Requires alert.create");
    }
    const existing = await this.get(id, ctx);
    if (existing.status !== "draft") {
      throw new BadRequestException("Only draft alerts can be edited");
    }
    const [updated] = await this.db
      .update(alerts)
      .set({
        ...(dto.headline !== undefined ? { headline: dto.headline.trim() } : {}),
        ...(dto.level !== undefined ? { level: dto.level } : {}),
        ...(dto.url !== undefined ? { url: dto.url?.trim() || null } : {}),
        ...(dto.expiresAt !== undefined
          ? { expiresAt: dto.expiresAt ? new Date(dto.expiresAt) : null }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(alerts.id, id))
      .returning();
    return updated;
  }

  /**
   * Send alert: draft → live + outbox alert.published in ONE transaction.
   * Workers then run purge → warm → push (registration order).
   */
  async send(id: string, dto: SendAlertDto, ctx: RequestContext) {
    if (!ctx.permissions.has("alert.send")) {
      throw new ForbiddenException("Requires alert.send");
    }
    if (dto.confirmed !== true) {
      throw new BadRequestException("Alert send requires confirmed=true");
    }

    const existing = await this.get(id, ctx);
    if (existing.status !== "draft") {
      throw new BadRequestException(
        `Cannot send alert in status '${existing.status}'`,
      );
    }
    if (!existing.headline.trim()) {
      throw new BadRequestException("headline is required");
    }

    const now = new Date();
    return this.db.transaction(async (tx) => {
      const [updated] = await tx
        .update(alerts)
        .set({
          status: "live",
          startsAt: now,
          updatedAt: now,
        })
        .where(eq(alerts.id, id))
        .returning();

      if (!updated) throw new NotFoundException("Alert not found");

      const cacheTags = [
        "alerts",
        `alert:${updated.id}`,
        `publication:${updated.publicationId}`,
      ];

      const [outboxRow] = await tx
        .insert(outbox)
        .values({
          eventType: "alert.published",
          eventVersion: 1,
          aggregateType: "alert",
          aggregateId: updated.id,
          publicationId: updated.publicationId,
          payload: {
            alertId: updated.id,
            headline: updated.headline,
            level: updated.level,
            url: updated.url ?? "",
            startsAt: now.toISOString(),
            expiresAt: updated.expiresAt?.toISOString() ?? null,
            cacheTags,
            note: dto.note ?? null,
          },
        })
        .returning();

      return {
        alert: updated,
        outbox: outboxRow
          ? { id: outboxRow.id, eventType: outboxRow.eventType }
          : null,
      };
    });
  }

  async expire(id: string, ctx: RequestContext) {
    if (!ctx.permissions.has("alert.send")) {
      throw new ForbiddenException("Requires alert.send");
    }
    const existing = await this.get(id, ctx);
    if (existing.status !== "live") {
      throw new BadRequestException("Only live alerts can be expired");
    }
    const now = new Date();
    return this.db.transaction(async (tx) => {
      const [updated] = await tx
        .update(alerts)
        .set({ status: "expired", updatedAt: now })
        .where(eq(alerts.id, id))
        .returning();

      await tx.insert(outbox).values({
        eventType: "alert.published",
        eventVersion: 1,
        aggregateType: "alert",
        aggregateId: id,
        publicationId: ctx.publicationId,
        payload: {
          alertId: id,
          headline: existing.headline,
          level: existing.level,
          url: existing.url ?? "",
          startsAt: existing.startsAt.toISOString(),
          expiresAt: now.toISOString(),
          status: "expired",
          cacheTags: ["alerts", `alert:${id}`, `publication:${ctx.publicationId}`],
        },
      });

      return updated;
    });
  }

  async listLive(ctx: RequestContext) {
    return this.db
      .select()
      .from(alerts)
      .where(
        and(
          eq(alerts.publicationId, ctx.publicationId),
          inArray(alerts.status, ["live"]),
        ),
      )
      .orderBy(desc(alerts.startsAt));
  }
}
