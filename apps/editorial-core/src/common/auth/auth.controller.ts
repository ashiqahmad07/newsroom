import { Controller, Get } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Env } from "../config/env.schema";

@Controller("auth")
export class AuthController {
  constructor(private readonly config: ConfigService<Env, true>) {}

  @Get("login-url")
  loginUrl() {
    const baseUrl = this.config.get("KEYCLOAK_URL", { infer: true });
    const realm = this.config.get("KEYCLOAK_REALM_STAFF", { infer: true });
    const clientId = this.config.get("KEYCLOAK_CLIENT_ID", { infer: true });
    const issuer = `${baseUrl}/realms/${realm}`;
    return {
      issuer,
      authorizationEndpoint: `${issuer}/protocol/openid-connect/auth`,
      tokenEndpoint: `${issuer}/protocol/openid-connect/token`,
      jwksUri: `${issuer}/protocol/openid-connect/certs`,
      clientId,
      realm,
    };
  }
}
