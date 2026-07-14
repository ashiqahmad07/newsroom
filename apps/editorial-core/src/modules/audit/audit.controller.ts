import { Controller, Get, Inject, Query, UseGuards } from "@nestjs/common";
import { desc } from "drizzle-orm";
import { JwtAuthGuard } from "../../common/auth/jwt-auth.guard";
import { PermissionGuard } from "../../common/policy/permission.guard";
import { RequirePermission } from "../../common/policy/require-permission.decorator";
import { DRIZZLE } from "../../database/database.constants";
import type { AppDatabase } from "../../database/database.module";
import { events } from "../../database/schema/audit";

@Controller("audit")
@UseGuards(JwtAuthGuard, PermissionGuard)
export class AuditController {
  constructor(@Inject(DRIZZLE) private readonly db: AppDatabase) {}

  @Get("events")
  @RequirePermission("audit.view")
  async listEvents(@Query("limit") limitRaw?: string) {
    const limit = Math.min(Math.max(Number(limitRaw ?? 50), 1), 200);
    return this.db.select().from(events).orderBy(desc(events.id)).limit(limit);
  }
}
