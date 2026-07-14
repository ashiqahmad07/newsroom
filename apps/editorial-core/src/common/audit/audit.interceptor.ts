import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request } from "express";
import { Observable, tap } from "rxjs";
import type { RequestContext } from "../auth/auth.types";
import { REQUEST_CONTEXT_KEY } from "../policy/permission.guard";
import { AUDIT_METADATA_KEY, type AuditMetadata } from "./audited.decorator";
import { AuditService } from "./audit.service";

const MUTATION_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

type AuditedRequest = Request & {
  [REQUEST_CONTEXT_KEY]?: RequestContext;
};

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly audit: AuditService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const metadata = this.reflector.getAllAndOverride<AuditMetadata | undefined>(
      AUDIT_METADATA_KEY,
      [context.getHandler(), context.getClass()],
    );

    const http = context.switchToHttp();
    const request = http.getRequest<AuditedRequest>();
    const method = request.method.toUpperCase();

    if (!metadata && !MUTATION_METHODS.has(method)) {
      return next.handle();
    }

    return next.handle().pipe(
      tap((responseBody) => {
        void this.writeAudit(request, metadata, responseBody, method);
      }),
    );
  }

  private async writeAudit(
    request: AuditedRequest,
    metadata: AuditMetadata | undefined,
    responseBody: unknown,
    method: string,
  ): Promise<void> {
    if (!MUTATION_METHODS.has(method)) {
      return;
    }

    const ctx = request[REQUEST_CONTEXT_KEY];
    const action = metadata?.action ?? `http.${method.toLowerCase()}`;
    const subjectType = metadata?.subjectType ?? "http_request";
    const subjectId = resolveSubjectId(request, responseBody, metadata);

    await this.audit.record({
      publicationId: ctx?.publicationId ?? null,
      actorType: ctx?.user.staffUserId ? "staff" : "system",
      actorId: ctx?.user.staffUserId ?? null,
      action,
      subjectType,
      subjectId,
      context: {
        method,
        path: request.path,
        params: request.params,
        ...(isRecord(request.body) && typeof request.body.note === "string"
          ? { note: request.body.note }
          : {}),
        ...(isRecord(responseBody) &&
        isRecord(responseBody.transition) &&
        typeof responseBody.transition.note === "string"
          ? {
              transition: {
                from: responseBody.transition.from,
                to: responseBody.transition.to,
                note: responseBody.transition.note,
              },
            }
          : {}),
      },
    });
  }
}

function resolveSubjectId(
  request: AuditedRequest,
  responseBody: unknown,
  metadata?: AuditMetadata,
): string | null {
  const source = metadata?.subjectIdFrom ?? "params.id";
  if (source === "params.id" && typeof request.params.id === "string") {
    return request.params.id;
  }
  if (source === "params.storyId" && typeof request.params.storyId === "string") {
    return request.params.storyId;
  }
  if (source === "body.id" && isRecord(request.body) && typeof request.body.id === "string") {
    return request.body.id;
  }
  if (source === "response.id" && isRecord(responseBody) && typeof responseBody.id === "string") {
    return responseBody.id;
  }
  if (source.startsWith("response.") && isRecord(responseBody)) {
    const path = source.slice("response.".length).split(".");
    let cur: unknown = responseBody;
    for (const key of path) {
      if (!isRecord(cur)) return null;
      cur = cur[key];
    }
    return typeof cur === "string" ? cur : null;
  }
  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
