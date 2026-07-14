import { Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { eq } from "drizzle-orm";
import type { Env } from "../config/env.schema";
import type { AuthUser, RequestContext, RoleAssignmentView } from "../auth/auth.types";
import { DRIZZLE } from "../../database/database.constants";
import type { AppDatabase } from "../../database/database.module";
import { roleAssignments, users } from "../../database/schema/staff";
import type { Permission } from "./permissions";
import { permissionsForRole } from "./role-catalog";

@Injectable()
export class PolicyService {
  constructor(
    @Inject(DRIZZLE) private readonly db: AppDatabase,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async resolveContext(authUser: AuthUser): Promise<RequestContext> {
    const publicationId = this.config.get("DEFAULT_PUBLICATION_ID", { infer: true });
    const staffUser = await this.ensureStaffUser(authUser);
    const assignments = await this.loadAssignments(staffUser.id, publicationId);
    const permissions = this.resolvePermissions(assignments);

    return {
      user: { ...authUser, staffUserId: staffUser.id },
      publicationId,
      permissions,
      assignments,
    };
  }

  hasPermission(context: RequestContext, permission: Permission): boolean {
    return context.permissions.has(permission);
  }

  private async ensureStaffUser(authUser: AuthUser) {
    const [existing] = await this.db
      .select()
      .from(users)
      .where(eq(users.keycloakSubject, authUser.keycloakSubject))
      .limit(1);
    if (existing) {
      return existing;
    }

    const [created] = await this.db
      .insert(users)
      .values({
        keycloakSubject: authUser.keycloakSubject,
        displayName: authUser.displayName,
        email: authUser.email || `${authUser.keycloakSubject}@staff.local`,
        status: "active",
      })
      .returning();

    if (!created) {
      throw new Error("Failed to provision staff user");
    }
    return created;
  }

  private async loadAssignments(
    userId: string,
    publicationId: string,
  ): Promise<RoleAssignmentView[]> {
    const rows = await this.db
      .select()
      .from(roleAssignments)
      .where(eq(roleAssignments.userId, userId));

    return rows
      .filter((row) => row.publicationId === publicationId)
      .map((row) => ({
        id: row.id,
        role: row.role,
        deskId: row.deskId,
        publicationId: row.publicationId,
      }));
  }

  private resolvePermissions(assignments: RoleAssignmentView[]): Set<Permission> {
    const granted = new Set<Permission>();
    for (const assignment of assignments) {
      for (const permission of permissionsForRole(assignment.role)) {
        granted.add(permission);
      }
    }
    return granted;
  }
}
