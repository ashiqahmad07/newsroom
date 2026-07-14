import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import type { Request } from "express";
import type { RequestContext } from "../auth/auth.types";
import { REQUEST_CONTEXT_KEY } from "./permission.guard";

export const RequestCtx = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): RequestContext => {
    const request = ctx
      .switchToHttp()
      .getRequest<Request & { [REQUEST_CONTEXT_KEY]: RequestContext }>();
    return request[REQUEST_CONTEXT_KEY];
  },
);
