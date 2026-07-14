import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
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
  PublishStoryDto,
  RejectStoryDto,
  SubmitStoryDto,
} from "./dto/publishing.dto";
import { PublishingService } from "./publishing.service";

@Controller("stories")
@UseGuards(JwtAuthGuard, PermissionGuard)
export class PublishingController {
  constructor(private readonly publishing: PublishingService) {}

  @Post(":id/submit")
  @RequirePermission("story.submit")
  @Audited({
    action: "story.submitted",
    subjectType: "story",
    subjectIdFrom: "params.id",
  })
  submit(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: SubmitStoryDto,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.publishing.submit(id, dto, ctx);
  }

  @Post(":id/publish")
  @RequirePermission("story.publish")
  @Audited({
    action: "story.published",
    subjectType: "story",
    subjectIdFrom: "params.id",
  })
  publish(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: PublishStoryDto,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.publishing.publish(id, dto, ctx);
  }

  @Post(":id/reject")
  @RequirePermission("story.edit.any")
  @Audited({
    action: "story.rejected",
    subjectType: "story",
    subjectIdFrom: "params.id",
  })
  reject(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: RejectStoryDto,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.publishing.reject(id, dto, ctx);
  }

  @Post(":id/unpublish")
  @RequirePermission("story.unpublish")
  @Audited({
    action: "story.unpublished",
    subjectType: "story",
    subjectIdFrom: "params.id",
  })
  unpublish(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: SubmitStoryDto,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.publishing.unpublish(id, dto, ctx);
  }
}
