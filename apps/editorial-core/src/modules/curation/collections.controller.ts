import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from "@nestjs/common";
import { Audited } from "../../common/audit/audited.decorator";
import type { RequestContext } from "../../common/auth/auth.types";
import { JwtAuthGuard } from "../../common/auth/jwt-auth.guard";
import { PermissionGuard } from "../../common/policy/permission.guard";
import { RequirePermission } from "../../common/policy/require-permission.decorator";
import { RequestCtx } from "../../common/policy/request-context.decorator";
import {
  CreateCollectionDto,
  ReplaceCollectionItemsDto,
  UpdateCollectionDto,
} from "./dto/collections.dto";
import { CollectionsService } from "./collections.service";

@Controller("collections")
@UseGuards(JwtAuthGuard, PermissionGuard)
export class CollectionsController {
  constructor(private readonly collections: CollectionsService) {}

  @Get()
  @RequirePermission("collection.edit")
  list(@RequestCtx() ctx: RequestContext) {
    return this.collections.list(ctx);
  }

  @Get("picker/stories")
  @RequirePermission("collection.edit")
  pickerStories(
    @RequestCtx() ctx: RequestContext,
    @Query("limit") limit?: string,
  ) {
    return this.collections.pickerStories(ctx, limit ? Number(limit) : 50);
  }

  @Get(":id")
  @RequirePermission("collection.edit")
  get(
    @Param("id", ParseUUIDPipe) id: string,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.collections.get(id, ctx);
  }

  @Post()
  @RequirePermission("collection.edit")
  @Audited({
    action: "collection.created",
    subjectType: "collection",
    subjectIdFrom: "response.id",
  })
  create(@Body() dto: CreateCollectionDto, @RequestCtx() ctx: RequestContext) {
    return this.collections.create(dto, ctx);
  }

  @Patch(":id")
  @RequirePermission("collection.edit")
  @Audited({
    action: "collection.updated",
    subjectType: "collection",
    subjectIdFrom: "params.id",
  })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateCollectionDto,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.collections.update(id, dto, ctx);
  }

  @Put(":id/items")
  @RequirePermission("collection.edit")
  @Audited({
    action: "collection.items_replaced",
    subjectType: "collection",
    subjectIdFrom: "params.id",
  })
  replaceItems(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: ReplaceCollectionItemsDto,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.collections.replaceItems(id, dto, ctx);
  }
}
