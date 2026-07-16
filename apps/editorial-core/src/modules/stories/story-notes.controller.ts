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
import { CreateStoryNoteDto, UpdateStoryNoteDto } from "./dto/story-notes.dto";
import { StoryNotesService } from "./story-notes.service";

@Controller("stories/:storyId/notes")
@UseGuards(JwtAuthGuard, PermissionGuard)
export class StoryNotesController {
  constructor(private readonly notes: StoryNotesService) {}

  @Get()
  @RequirePermission("story.edit.any", "story.edit.own", "story.publish", "story.submit")
  list(
    @Param("storyId", ParseUUIDPipe) storyId: string,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.notes.list(storyId, ctx);
  }

  @Post()
  @RequirePermission("story.edit.any", "story.edit.own", "story.publish", "story.submit")
  @Audited({
    action: "story.note.created",
    subjectType: "story",
    subjectIdFrom: "params.storyId",
  })
  create(
    @Param("storyId", ParseUUIDPipe) storyId: string,
    @Body() dto: CreateStoryNoteDto,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.notes.create(storyId, dto, ctx);
  }

  @Patch(":noteId")
  @RequirePermission("story.edit.any", "story.edit.own", "story.publish")
  @Audited({
    action: "story.note.updated",
    subjectType: "story",
    subjectIdFrom: "params.storyId",
  })
  update(
    @Param("storyId", ParseUUIDPipe) storyId: string,
    @Param("noteId", ParseUUIDPipe) noteId: string,
    @Body() dto: UpdateStoryNoteDto,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.notes.update(storyId, noteId, dto, ctx);
  }

  @Delete(":noteId")
  @RequirePermission("story.edit.any", "story.edit.own", "story.publish")
  @Audited({
    action: "story.note.deleted",
    subjectType: "story",
    subjectIdFrom: "params.storyId",
  })
  remove(
    @Param("storyId", ParseUUIDPipe) storyId: string,
    @Param("noteId", ParseUUIDPipe) noteId: string,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.notes.softDelete(storyId, noteId, ctx);
  }
}
