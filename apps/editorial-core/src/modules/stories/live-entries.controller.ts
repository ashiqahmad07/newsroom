import {
  Body,
  Controller,
  Delete,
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
  CreateLiveEntryDto,
  UpdateLiveEntryDto,
} from "./dto/live-entries.dto";
import { LiveEntriesService } from "./live-entries.service";

@Controller("stories/:storyId")
@UseGuards(JwtAuthGuard, PermissionGuard)
export class LiveEntriesController {
  constructor(private readonly entries: LiveEntriesService) {}

  @Get("entries")
  @RequirePermission("liveblog.write", "story.edit.any", "story.edit.own")
  list(
    @Param("storyId", ParseUUIDPipe) storyId: string,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.entries.list(storyId, ctx);
  }

  @Post("entries")
  @RequirePermission("liveblog.write")
  @Audited({
    action: "live_entry.created",
    subjectType: "story",
    subjectIdFrom: "params.storyId",
  })
  create(
    @Param("storyId", ParseUUIDPipe) storyId: string,
    @Body() dto: CreateLiveEntryDto,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.entries.create(storyId, dto, ctx);
  }

  @Patch("entries/:entryId")
  @RequirePermission("liveblog.write")
  @Audited({
    action: "live_entry.updated",
    subjectType: "story",
    subjectIdFrom: "params.storyId",
  })
  update(
    @Param("storyId", ParseUUIDPipe) storyId: string,
    @Param("entryId", ParseUUIDPipe) entryId: string,
    @Body() dto: UpdateLiveEntryDto,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.entries.update(storyId, entryId, dto, ctx);
  }

  @Delete("entries/:entryId")
  @RequirePermission("liveblog.write")
  @Audited({
    action: "live_entry.deleted",
    subjectType: "story",
    subjectIdFrom: "params.storyId",
  })
  remove(
    @Param("storyId", ParseUUIDPipe) storyId: string,
    @Param("entryId", ParseUUIDPipe) entryId: string,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.entries.softDelete(storyId, entryId, ctx);
  }

  @Post("live-presence")
  @RequirePermission("liveblog.write")
  presence(
    @Param("storyId", ParseUUIDPipe) storyId: string,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.entries.presence(storyId, ctx);
  }
}
