import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request } from "express";
import { AUTH_USER_KEY } from "../auth/jwt-auth.guard";
import type { AuthUser, RequestContext } from "../auth/auth.types";
import { PolicyService } from "./policy.service";
import type { Permission } from "./permissions";
import { REQUIRE_PERMISSION_KEY } from "./require-permission.decorator";

export const REQUEST_CONTEXT_KEY = "requestContext";

type PolicyRequest = Request & {
  [AUTH_USER_KEY]?: AuthUser;
  [REQUEST_CONTEXT_KEY]?: RequestContext;
};

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly policy: PolicyService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<Permission[] | undefined>(
      REQUIRE_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    const request = context.switchToHttp().getRequest<PolicyRequest>();
    const authUser = request[AUTH_USER_KEY];
    if (!authUser) {
      throw new UnauthorizedException("Authentication required");
    }

    const requestContext = await this.policy.resolveContext(authUser);
    request[REQUEST_CONTEXT_KEY] = requestContext;

    if (!required || required.length === 0) {
      return true;
    }

    const allowed = required.some((permission) =>
      this.policy.hasPermission(requestContext, permission),
    );
    if (!allowed) {
      throw new ForbiddenException("Insufficient permissions");
    }

    return true;
  }
}
