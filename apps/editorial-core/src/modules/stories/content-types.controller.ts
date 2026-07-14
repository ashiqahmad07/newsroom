import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from "@nestjs/common";
import { Audited } from "../../common/audit/audited.decorator";
import { JwtAuthGuard } from "../../common/auth/jwt-auth.guard";
import type { RequestContext } from "../../common/auth/auth.types";
import { PermissionGuard } from "../../common/policy/permission.guard";
import { RequirePermission } from "../../common/policy/require-permission.decorator";
import { RequestCtx } from "../../common/policy/request-context.decorator";
import { ContentTypesService } from "./content-types.service";
import { CreateContentTypeDto, NewContentTypeVersionDto } from "./dto/stories.dto";

@Controller("content-types")
@UseGuards(JwtAuthGuard, PermissionGuard)
export class ContentTypesController {
  constructor(private readonly contentTypes: ContentTypesService) {}

  @Get()
  @RequirePermission("contenttype.manage")
  list(@RequestCtx() ctx: RequestContext) {
    return this.contentTypes.list(ctx.publicationId);
  }

  @Get(":id")
  @RequirePermission("contenttype.manage")
  getOne(
    @Param("id", ParseUUIDPipe) id: string,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.contentTypes.getWithCurrentVersion(id, ctx.publicationId);
  }

  @Get(":id/versions")
  @RequirePermission("contenttype.manage")
  listVersions(
    @Param("id", ParseUUIDPipe) id: string,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.contentTypes.listVersions(id, ctx.publicationId);
  }

  @Post()
  @RequirePermission("contenttype.manage")
  @Audited({
    action: "contenttype.created",
    subjectType: "content_type",
    subjectIdFrom: "response.id",
  })
  create(@Body() dto: CreateContentTypeDto, @RequestCtx() ctx: RequestContext) {
    return this.contentTypes.create(
      dto,
      ctx.publicationId,
      ctx.user.staffUserId,
    );
  }

  @Post(":id/versions")
  @RequirePermission("contenttype.manage")
  @Audited({
    action: "contenttype.version_created",
    subjectType: "content_type",
    subjectIdFrom: "params.id",
  })
  newVersion(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: NewContentTypeVersionDto,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.contentTypes.createVersion(
      id,
      dto,
      ctx.publicationId,
      ctx.user.staffUserId,
    );
  }
}
