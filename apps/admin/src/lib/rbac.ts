/** Mirrors editorial-core role-catalog / 04-rbac-map.md — keep in sync. */
export const STAFF_ROLES = [
  "contributor",
  "reporter",
  "section_editor",
  "editor",
  "curator",
  "admin",
] as const;

export type StaffRole = (typeof STAFF_ROLES)[number];

export const ROLE_PERMISSIONS: Record<StaffRole, readonly string[]> = {
  contributor: ["story.create", "story.edit.own", "story.submit", "media.upload"],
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
  curator: ["alert.create", "collection.edit", "media.upload"],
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

export function formatRole(role: string): string {
  return role.replace(/_/g, " ");
}
