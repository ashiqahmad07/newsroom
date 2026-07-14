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
import { CreateSectionDto, UpdateSectionDto } from "./dto/sections.dto";
import { SectionsService } from "./sections.service";

@Controller("sections")
@UseGuards(JwtAuthGuard, PermissionGuard)
export class SectionsController {
  constructor(private readonly sections: SectionsService) {}

  @Get()
  @RequirePermission("taxonomy.manage", "collection.edit")
  list(@RequestCtx() ctx: RequestContext) {
    return this.sections.list(ctx);
  }

  @Get(":id")
  @RequirePermission("taxonomy.manage", "collection.edit")
  get(
    @Param("id", ParseUUIDPipe) id: string,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.sections.get(id, ctx);
  }

  @Post()
  @RequirePermission("taxonomy.manage")
  @Audited({
    action: "section.created",
    subjectType: "section",
    subjectIdFrom: "response.section.id",
  })
  create(@Body() dto: CreateSectionDto, @RequestCtx() ctx: RequestContext) {
    return this.sections.create(dto, ctx);
  }

  @Patch(":id")
  @RequirePermission("taxonomy.manage")
  @Audited({
    action: "section.updated",
    subjectType: "section",
    subjectIdFrom: "params.id",
  })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateSectionDto,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.sections.update(id, dto, ctx);
  }
}
