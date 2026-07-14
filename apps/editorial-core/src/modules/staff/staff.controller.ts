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
import { JwtAuthGuard } from "../../common/auth/jwt-auth.guard";
import { PermissionGuard } from "../../common/policy/permission.guard";
import { RequirePermission } from "../../common/policy/require-permission.decorator";
import { RequestCtx } from "../../common/policy/request-context.decorator";
import type { RequestContext } from "../../common/auth/auth.types";
import {
  CreateDeskDto,
  CreateRoleAssignmentDto,
  CreateStaffUserDto,
  UpdateStaffUserDto,
} from "./dto/staff.dto";
import { StaffService } from "./staff.service";

@Controller("staff")
@UseGuards(JwtAuthGuard, PermissionGuard)
export class StaffController {
  constructor(private readonly staff: StaffService) {}

  @Get("users")
  @RequirePermission("staff.manage")
  listUsers() {
    return this.staff.listUsers();
  }

  @Post("users")
  @RequirePermission("staff.manage")
  @Audited({ action: "staff.user.created", subjectType: "staff_user", subjectIdFrom: "response.id" })
  createUser(@Body() dto: CreateStaffUserDto, @RequestCtx() ctx: RequestContext) {
    return this.staff.createUser(dto, ctx.publicationId);
  }

  @Patch("users/:id")
  @RequirePermission("staff.manage")
  @Audited({ action: "staff.user.updated", subjectType: "staff_user", subjectIdFrom: "params.id" })
  updateUser(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() dto: UpdateStaffUserDto,
  ) {
    return this.staff.updateUser(id, dto);
  }

  @Get("desks")
  @RequirePermission("staff.manage")
  listDesks(@RequestCtx() ctx: RequestContext) {
    return this.staff.listDesks(ctx.publicationId);
  }

  @Post("desks")
  @RequirePermission("staff.manage")
  @Audited({ action: "staff.desk.created", subjectType: "desk", subjectIdFrom: "response.id" })
  createDesk(@Body() dto: CreateDeskDto, @RequestCtx() ctx: RequestContext) {
    return this.staff.createDesk(dto, ctx.publicationId);
  }

  @Get("role-assignments")
  @RequirePermission("staff.manage")
  listRoleAssignments(@RequestCtx() ctx: RequestContext) {
    return this.staff.listRoleAssignments(ctx.publicationId);
  }

  @Post("role-assignments")
  @RequirePermission("staff.manage")
  @Audited({
    action: "staff.role_assignment.created",
    subjectType: "role_assignment",
    subjectIdFrom: "response.id",
  })
  createRoleAssignment(
    @Body() dto: CreateRoleAssignmentDto,
    @RequestCtx() ctx: RequestContext,
  ) {
    return this.staff.createRoleAssignment(dto, ctx.publicationId);
  }

  @Delete("role-assignments/:id")
  @RequirePermission("staff.manage")
  @Audited({
    action: "staff.role_assignment.deleted",
    subjectType: "role_assignment",
    subjectIdFrom: "params.id",
  })
  deleteRoleAssignment(@Param("id", ParseUUIDPipe) id: string) {
    return this.staff.deleteRoleAssignment(id);
  }
}
