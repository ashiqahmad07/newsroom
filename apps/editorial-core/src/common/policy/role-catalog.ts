import type { Permission } from "./permissions";
import type { StaffRole } from "../constants";

/**
 * Default role → permission map from 04-rbac-map.md.
 * Assignments in staff.role_assignments reference these role names;
 * effective permissions are resolved at runtime (desk scope applied separately).
 */
export const ROLE_PERMISSIONS: Record<StaffRole, readonly Permission[]> = {
  contributor: [
    "story.create",
    "story.edit.own",
    "story.submit",
    "media.upload",
  ],
  reporter: [
    "story.create",
    "story.edit.own",
    "story.submit",
    "liveblog.write",
    "media.upload",
  ],
  section_editor: [
    "story.create",
    "story.edit.own",
    "story.edit.any",
    "story.submit",
    "story.publish",
    "story.unpublish",
    "story.schedule",
    "liveblog.write",
    "alert.create",
    "collection.edit",
    "media.upload",
    "syndication.fetch",
  ],
  editor: [
    "story.create",
    "story.edit.own",
    "story.edit.any",
    "story.submit",
    "story.schedule",
    "story.delete",
    "liveblog.write",
    "alert.create",
    "alert.send",
    "collection.edit",
    "media.upload",
    "media.manage",
    "taxonomy.manage",
    "audit.view",
    "syndication.fetch",
  ],
  curator: [
    "alert.create",
    "collection.edit",
    "media.upload",
  ],
  admin: [
    "story.create",
    "story.edit.own",
    "story.edit.any",
    "story.submit",
    "story.publish",
    "story.unpublish",
    "story.schedule",
    "story.delete",
    "liveblog.write",
    "alert.create",
    "alert.send",
    "collection.edit",
    "media.upload",
    "media.manage",
    "taxonomy.manage",
    "contenttype.manage",
    "workflow.manage",
    "staff.manage",
    "redirects.manage",
    "settings.manage",
    "audit.view",
    "syndication.fetch",
    "story.approve.syndicated",
  ],
};

export function permissionsForRole(role: string): readonly Permission[] {
  if (role in ROLE_PERMISSIONS) {
    return ROLE_PERMISSIONS[role as StaffRole];
  }
  return [];
}
