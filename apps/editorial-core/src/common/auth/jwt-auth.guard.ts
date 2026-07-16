import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import type { Request } from "express";
import type { Env } from "../config/env.schema";
import type { AuthUser } from "./auth.types";

export const AUTH_USER_KEY = "authUser";

type AuthenticatedRequest = Request & { [AUTH_USER_KEY]?: AuthUser };

@Injectable()
export class JwtAuthGuard implements CanActivate {
  private jwks: ReturnType<typeof createRemoteJWKSet> | null = null;

  private issuer = "";

  constructor(private readonly config: ConfigService<Env, true>) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = extractBearerToken(request.headers.authorization);
    if (!token) {
      throw new UnauthorizedException("Missing bearer token");
    }

    const payload = await this.verifyToken(token);
    const user = mapPayloadToAuthUser(payload);
    request[AUTH_USER_KEY] = user;
    return true;
  }

  private getJwks(): ReturnType<typeof createRemoteJWKSet> {
    if (!this.jwks) {
      const baseUrl = this.config.get("KEYCLOAK_URL", { infer: true });
      const realm = this.config.get("KEYCLOAK_REALM_STAFF", { infer: true });
      this.issuer = `${baseUrl}/realms/${realm}`;
      const certsUrl = new URL(
        `${baseUrl}/realms/${realm}/protocol/openid-connect/certs`,
      );
      this.jwks = createRemoteJWKSet(certsUrl);
    }
    return this.jwks;
  }

  private async verifyToken(token: string): Promise<JWTPayload> {
    const clientId = this.config.get("KEYCLOAK_CLIENT_ID", { infer: true });
    const accepted = this.config
      .get("KEYCLOAK_ACCEPTED_CLIENTS", { infer: true })
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const allowed = new Set([clientId, ...accepted]);
    try {
      const { payload } = await jwtVerify(token, this.getJwks(), {
        issuer: this.issuer,
      });
      if (!isAudienceValid(payload, allowed)) {
        throw new UnauthorizedException("Invalid token audience");
      }
      return payload;
    } catch (err) {
      if (err instanceof UnauthorizedException) {
        throw err;
      }
      throw new UnauthorizedException("Invalid or expired token");
    }
  }
}

function isAudienceValid(payload: JWTPayload, allowedClients: Set<string>): boolean {
  if (typeof payload.azp === "string" && allowedClients.has(payload.azp)) {
    return true;
  }
  const aud = payload.aud;
  if (typeof aud === "string") {
    return allowedClients.has(aud) || aud === "account";
  }
  if (Array.isArray(aud)) {
    return aud.some((a) => allowedClients.has(a) || a === "account");
  }
  return false;
}

function extractBearerToken(header?: string): string | null {
  if (!header?.startsWith("Bearer ")) {
    return null;
  }
  const token = header.slice("Bearer ".length).trim();
  return token.length > 0 ? token : null;
}

function mapPayloadToAuthUser(payload: JWTPayload): AuthUser {
  const sub = payload.sub;
  if (!sub) {
    throw new UnauthorizedException("Token missing subject");
  }

  const email =
    typeof payload.email === "string"
      ? payload.email
      : typeof payload.preferred_username === "string"
        ? payload.preferred_username
        : "";

  const displayName =
    typeof payload.name === "string"
      ? payload.name
      : email || sub;

  return {
    keycloakSubject: sub,
    email,
    displayName,
    staffUserId: null,
  };
}
