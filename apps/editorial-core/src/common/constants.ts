export const DEFAULT_PUBLICATION_ID = "00000000-0000-4000-8000-000000000001";

export const STAFF_ROLES = [
  "contributor",
  "reporter",
  "section_editor",
  "editor",
  "curator",
  "admin",
] as const;

export type StaffRole = (typeof STAFF_ROLES)[number];
