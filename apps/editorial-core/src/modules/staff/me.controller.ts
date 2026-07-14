import { Controller, Get, UseGuards } from "@nestjs/common";
import { JwtAuthGuard } from "../../common/auth/jwt-auth.guard";
import { CurrentUser } from "../../common/auth/current-user.decorator";
import type { AuthUser } from "../../common/auth/auth.types";
import { PermissionGuard } from "../../common/policy/permission.guard";
import { RequestCtx } from "../../common/policy/request-context.decorator";
import type { RequestContext } from "../../common/auth/auth.types";

/**
 * Authenticated identity + effective permissions.
 * Phase 2 done-criteria: proves Keycloak login + role_assignments resolution.
 */
@Controller("me")
@UseGuards(JwtAuthGuard, PermissionGuard)
export class MeController {
  @Get()
  getMe(@CurrentUser() user: AuthUser, @RequestCtx() ctx: RequestContext) {
    return {
      user: ctx.user,
      publicationId: ctx.publicationId,
      assignments: ctx.assignments,
      permissions: [...ctx.permissions],
      keycloak: {
        subject: user.keycloakSubject,
        email: user.email,
        displayName: user.displayName,
      },
    };
  }
}
