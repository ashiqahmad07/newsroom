import type { Permission } from "../policy/permissions";

export interface AuthUser {
  keycloakSubject: string;
  email: string;
  displayName: string;
  staffUserId: string | null;
}

export interface RequestContext {
  user: AuthUser;
  publicationId: string;
  permissions: Set<Permission>;
  assignments: RoleAssignmentView[];
}

export interface RoleAssignmentView {
  id: string;
  role: string;
  deskId: string | null;
  publicationId: string;
}
