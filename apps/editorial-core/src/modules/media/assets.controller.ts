import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { Response } from "express";
import { Audited } from "../../common/audit/audited.decorator";
import type { RequestContext } from "../../common/auth/auth.types";
import { JwtAuthGuard } from "../../common/auth/jwt-auth.guard";
import { PermissionGuard } from "../../common/policy/permission.guard";
import { RequirePermission } from "../../common/policy/require-permission.decorator";
import { RequestCtx } from "../../common/policy/request-context.decorator";
import { AssetsService, type UploadedBinary } from "./assets.service";
import { CreateAssetDto, UpdateAssetDto } from "./dto/assets.dto";

@Controller("media/assets")
@UseGuards(JwtAuthGuard, PermissionGuard)
export class AssetsController {
  constructor(private readonly assets: AssetsService) {}

  @Get()
  @RequirePermission("media.upload", "media.manage")
  list(
    @RequestCtx() ctx: RequestContext,
    @Query("q") q?: string,
    @Query("kind") kind?: string,
  ) {
    return this.assets.list(ctx, q, kind);
  }

  @Get(":id")
  @RequirePermission("media.upload", "media.manage")
  get(@Param("id", ParseUUIDPipe) id: string, @RequestCtx() ctx: RequestContext) {
    return this.assets.get(id, ctx);
  }

  @Post()
  @RequirePermission("media.upload")
  @Audited({ action: "asset.created", subjectType: "asset", subjectIdFrom: "response.asset.id" })
  create(@Body() dto: CreateAssetDto, @RequestCtx() ctx: RequestContext) {
    return this.assets.create(dto, ctx);
  }

  @Post(":id/upload")
  @RequirePermission("media.upload")
  @UseInterceptors(FileInterceptor("file"))
  upload(
    @Param("id", ParseUUIDPipe) id: string,
    @UploadedFile() file: UploadedBinary,
    @RequestCtx() ctx: RequestContext,
  ) {
    if (!file) throw new BadRequestException("file is required");
    return this.assets.saveUpload(id, file, ctx);
  }

  @Get(":id/file")
  async file(
    @Param("id", ParseUUIDPipe) id: string,
    @RequestCtx() ctx: RequestContext,
    @Res() res: Response,
  ) {
    const { stream, asset } = await this.assets.readStream(id, ctx);
    if (asset.mime) res.setHeader("Content-Type", asset.mime);
    stream.pipe(res);
  }

  @Patch(":id")
  @RequirePermission("media.manage")
  @Audited({ action: "asset.updated", subjectType: "asset", subjectIdFrom: "params.id" })
  update(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateAssetDto,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.assets.update(id, dto, ctx);
  }
}
