import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { IsArray, IsIn, IsInt, IsOptional, IsString, Matches, Max, Min, ValidateIf } from "class-validator";
import { JwtAuthGuard } from "../../common/auth/jwt-auth.guard";
import type { RequestContext } from "../../common/auth/auth.types";
import { PermissionGuard } from "../../common/policy/permission.guard";
import { RequirePermission } from "../../common/policy/require-permission.decorator";
import { RequestCtx } from "../../common/policy/request-context.decorator";
import { SyndicationService } from "./syndication.service";

class StartRunDto {
  @IsIn(["latest", "date", "range"])
  mode!: "latest" | "date" | "range";

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  categories?: string[];

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(50)
  perCategory?: number;

  @ValidateIf((o: StartRunDto) => o.mode === "date" || o.mode === "range")
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  dateFrom?: string;

  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  dateTo?: string;
}

@Controller("syndication")
@UseGuards(JwtAuthGuard, PermissionGuard)
export class SyndicationController {
  constructor(private readonly syndication: SyndicationService) {}

  @Post("runs")
  @HttpCode(202)
  @RequirePermission("syndication.fetch")
  async startRun(@Body() dto: StartRunDto, @RequestCtx() ctx: RequestContext) {
    const runId = await this.syndication.startRunAsync({
      mode: dto.mode,
      ctx,
      triggeredBy: ctx.user.staffUserId ?? "api",
      ...(dto.categories ? { categories: dto.categories } : {}),
      ...(dto.perCategory != null ? { perCategory: dto.perCategory } : {}),
      ...(dto.dateFrom ? { dateFrom: dto.dateFrom } : {}),
      ...(dto.dateTo ? { dateTo: dto.dateTo } : {}),
    });
    return { runId };
  }

  @Get("runs")
  @RequirePermission("syndication.fetch")
  listRuns(@Query("limit") limit?: string) {
    const n = limit ? Number(limit) : 20;
    return this.syndication.listRuns(Number.isFinite(n) ? n : 20);
  }

  @Get("runs/:id")
  @RequirePermission("syndication.fetch")
  getRun(@Param("id", ParseUUIDPipe) id: string) {
    return this.syndication.getRun(id);
  }

  @Get("status")
  @RequirePermission("syndication.fetch")
  status() {
    return this.syndication.getStatus();
  }
}
