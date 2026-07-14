import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import type { Request } from "express";
import { AUTH_USER_KEY } from "./jwt-auth.guard";
import type { AuthUser } from "./auth.types";

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser => {
    const request = ctx.switchToHttp().getRequest<Request & { [AUTH_USER_KEY]: AuthUser }>();
    return request[AUTH_USER_KEY];
  },
);
