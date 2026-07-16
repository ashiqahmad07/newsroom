import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { Audited } from "../../common/audit/audited.decorator";
import { JwtAuthGuard } from "../../common/auth/jwt-auth.guard";
import type { RequestContext } from "../../common/auth/auth.types";
import { PermissionGuard } from "../../common/policy/permission.guard";
import { RequirePermission } from "../../common/policy/require-permission.decorator";
import { RequestCtx } from "../../common/policy/request-context.decorator";
import {
  AutosaveStoryDto,
  BulkDeleteStoriesDto,
  CreateStoryDto,
  RollbackStoryDto,
} from "./dto/stories.dto";
import { StoriesService } from "./stories.service";

@Controller("stories")
@UseGuards(JwtAuthGuard, PermissionGuard)
export class StoriesController {
  constructor(private readonly stories: StoriesService) {}

  @Get()
  @RequirePermission("story.edit.own", "story.edit.any")
  list(
    @RequestCtx() ctx: RequestContext,
    @Query("status") status?: string,
    @Query("source") source?: string,
  ) {
    return this.stories.list(ctx.publicationId, status, source);
  }

  @Get(":id")
  @RequirePermission("story.edit.own", "story.edit.any")
  getOne(
    @Param("id", ParseUUIDPipe) id: string,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.stories.getDetail(id, ctx.publicationId);
  }

  @Post()
  @RequirePermission("story.create")
  @Audited({ action: "story.created", subjectType: "story", subjectIdFrom: "response.id" })
  create(@Body() dto: CreateStoryDto, @RequestCtx() ctx: RequestContext) {
    return this.stories.create(dto, ctx);
  }

  @Post("bulk-delete")
  @RequirePermission("story.delete")
  @Audited({
    action: "story.deleted.bulk",
    subjectType: "story",
  })
  bulkDelete(@Body() dto: BulkDeleteStoriesDto, @RequestCtx() ctx: RequestContext) {
    return this.stories.bulkDelete(dto.ids, ctx);
  }

  @Patch(":id/autosave")
  @RequirePermission("story.edit.own", "story.edit.any")
  @Audited({ action: "story.autosaved", subjectType: "story", subjectIdFrom: "params.id" })
  autosave(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: AutosaveStoryDto,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.stories.autosave(id, dto, ctx);
  }

  @Post(":id/lock")
  @RequirePermission("story.edit.own", "story.edit.any")
  acquireLock(
    @Param("id", ParseUUIDPipe) id: string,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.stories.acquireLock(id, ctx);
  }

  @Post(":id/unlock")
  @RequirePermission("story.edit.own", "story.edit.any")
  releaseLock(
    @Param("id", ParseUUIDPipe) id: string,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.stories.releaseLock(id, ctx);
  }

  @Get(":id/versions")
  @RequirePermission("story.edit.own", "story.edit.any")
  listVersions(@Param("id", ParseUUIDPipe) id: string) {
    return this.stories.listVersions(id);
  }

  @Get(":id/versions/:version")
  @RequirePermission("story.edit.own", "story.edit.any")
  getVersion(
    @Param("id", ParseUUIDPipe) id: string,
    @Param("version", ParseIntPipe) version: number,
  ) {
    return this.stories.getVersion(id, version);
  }

  @Post(":id/rollback")
  @RequirePermission("story.edit.own", "story.edit.any")
  @Audited({ action: "story.rollback", subjectType: "story", subjectIdFrom: "params.id" })
  rollback(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: RollbackStoryDto,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.stories.rollback(id, dto.version, ctx);
  }

  @Delete(":id")
  @RequirePermission("story.delete")
  @Audited({ action: "story.deleted", subjectType: "story", subjectIdFrom: "params.id" })
  deleteOne(
    @Param("id", ParseUUIDPipe) id: string,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.stories.softDelete(id, ctx);
  }
}
