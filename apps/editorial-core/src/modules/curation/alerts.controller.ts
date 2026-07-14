import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { Audited } from "../../common/audit/audited.decorator";
import type { RequestContext } from "../../common/auth/auth.types";
import { JwtAuthGuard } from "../../common/auth/jwt-auth.guard";
import { PermissionGuard } from "../../common/policy/permission.guard";
import { RequirePermission } from "../../common/policy/require-permission.decorator";
import { RequestCtx } from "../../common/policy/request-context.decorator";
import {
  CreateAlertDto,
  SendAlertDto,
  UpdateAlertDto,
} from "./dto/alerts.dto";
import { AlertsService } from "./alerts.service";

@Controller("alerts")
@UseGuards(JwtAuthGuard, PermissionGuard)
export class AlertsController {
  constructor(private readonly alerts: AlertsService) {}

  @Get()
  @RequirePermission("alert.create", "alert.send")
  list(@RequestCtx() ctx: RequestContext) {
    return this.alerts.list(ctx);
  }

  @Get(":id")
  @RequirePermission("alert.create", "alert.send")
  get(
    @Param("id", ParseUUIDPipe) id: string,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.alerts.get(id, ctx);
  }

  @Post()
  @RequirePermission("alert.create")
  @Audited({
    action: "alert.created",
    subjectType: "alert",
    subjectIdFrom: "response.id",
  })
  create(@Body() dto: CreateAlertDto, @RequestCtx() ctx: RequestContext) {
    return this.alerts.create(dto, ctx);
  }

  @Patch(":id")
  @RequirePermission("alert.create")
  @Audited({
    action: "alert.updated",
    subjectType: "alert",
    subjectIdFrom: "params.id",
  })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateAlertDto,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.alerts.update(id, dto, ctx);
  }

  @Post(":id/send")
  @RequirePermission("alert.send")
  @Audited({
    action: "alert.sent",
    subjectType: "alert",
    subjectIdFrom: "params.id",
  })
  send(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: SendAlertDto,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.alerts.send(id, dto, ctx);
  }

  @Post(":id/expire")
  @RequirePermission("alert.send")
  @Audited({
    action: "alert.expired",
    subjectType: "alert",
    subjectIdFrom: "params.id",
  })
  expire(
    @Param("id", ParseUUIDPipe) id: string,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.alerts.expire(id, ctx);
  }
}
