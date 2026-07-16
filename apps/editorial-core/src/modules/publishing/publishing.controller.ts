import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from "@nestjs/common";
import { IsArray, IsUUID } from "class-validator";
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

class BulkStoryIdsDto {
  @IsArray()
  @IsUUID("4", { each: true })
  ids!: string[];
}

class ApproveSyndicatedBulkDto extends PublishStoryDto {
  @IsArray()
  @IsUUID("4", { each: true })
  ids!: string[];
}

@Controller("stories")
@UseGuards(JwtAuthGuard, PermissionGuard)
export class PublishingController {
  constructor(private readonly publishing: PublishingService) {}

  @Post("syndicated/approve-bulk")
  @RequirePermission("story.approve.syndicated")
  @Audited({
    action: "story.syndicated.approved.bulk",
    subjectType: "story",
  })
  approveSyndicatedBulk(
    @Body() dto: ApproveSyndicatedBulkDto,
    @RequestCtx() ctx: RequestContext,
  ) {
    const { ids, ...publishDto } = dto;
    return this.publishing.approveSyndicatedBulk(ids, publishDto, ctx);
  }

  @Post("syndicated/submit-bulk")
  @RequirePermission("story.submit")
  @Audited({
    action: "story.syndicated.submitted.bulk",
    subjectType: "story",
  })
  submitSyndicatedBulk(
    @Body() dto: BulkStoryIdsDto,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.publishing.submitSyndicatedBulk(dto.ids, ctx);
  }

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

  @Post(":id/approve-syndicated")
  @RequirePermission("story.approve.syndicated")
  @Audited({
    action: "story.syndicated.approved",
    subjectType: "story",
    subjectIdFrom: "params.id",
  })
  approveSyndicated(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: PublishStoryDto,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.publishing.approveSyndicated(id, dto, ctx);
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
