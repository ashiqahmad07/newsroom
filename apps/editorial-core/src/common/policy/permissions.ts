/**
 * Permission vocabulary — must match 04-rbac-map.md and workflow.transitions.
 */
export const PERMISSIONS = [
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
  "taxonomy.manage",
  "media.upload",
  "media.manage",
  "contenttype.manage",
  "workflow.manage",
  "staff.manage",
  "redirects.manage",
  "settings.manage",
  "audit.view",
  "syndication.fetch",
  "story.approve.syndicated",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export function isPermission(value: string): value is Permission {
  return (PERMISSIONS as readonly string[]).includes(value);
}
