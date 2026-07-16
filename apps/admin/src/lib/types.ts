export type FieldType =
  | "text"
  | "richtext"
  | "number"
  | "boolean"
  | "date"
  | "datetime"
  | "select"
  | "multi_select"
  | "media"
  | "story_ref"
  | "url"
  | "repeater";

export interface FieldDefinition {
  name: string;
  type: FieldType;
  label: string;
  required?: boolean;
  queryable?: boolean;
  options?: Record<string, unknown>;
}

export interface ContentTypeDefinition {
  fields: FieldDefinition[];
  allowedBlocks?: string[];
  template?: string;
}

export interface ContentType {
  id: string;
  slug: string;
  label: string;
  currentVersion: number;
  status: string;
  currentDefinition?: ContentTypeDefinition;
}

export interface StoryRow {
  id: string;
  headline: string;
  slug: string | null;
  status: string;
  contentTypeId: string;
  contentTypeVersion: number;
  updatedAt: string;
  sourceName?: string | null;
  sourceRef?: string | null;
  sourceUrl?: string | null;
}

export interface StoryDetail {
  story: StoryRow & {
    body: Record<string, unknown>;
    customFields: Record<string, unknown>;
    seo: Record<string, unknown>;
    primarySectionId: string | null;
  };
  definition: ContentTypeDefinition;
  tagIds: string[];
  relatedStoryIds: string[];
  lock: { holderName: string } | null;
  presence: { editors: Array<{ displayName: string }> };
  versions: Array<{ version: number; note: string | null; createdAt: string }>;
}

export interface LiveEntry {
  id: string;
  storyId: string;
  seq: number | null;
  body: Record<string, unknown>;
  status: string;
  pinned: boolean;
  keyEvent: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StoryNoteRow {
  id: string;
  storyId: string;
  parentId: string | null;
  body: string;
  authorId: string | null;
  authorName: string;
  createdAt: string;
  updatedAt: string;
}

export interface AlertRow {
  id: string;
  headline: string;
  level: string;
  url: string | null;
  status: string;
  startsAt: string;
  expiresAt: string | null;
  createdAt: string;
}

export interface CollectionRow {
  id: string;
  slug: string;
  name: string;
  type: string;
  rules: Record<string, unknown> | null;
  status: string;
  updatedAt: string;
}

export interface CollectionItemRow {
  id: string;
  position: number;
  itemType: "story" | "collection";
  storyId: string | null;
  childCollectionId: string | null;
  associatedMetadata: {
    layout?: string;
    options?: Record<string, unknown>;
    storyLimit?: number;
    nestedLimit?: Array<number | null>;
  };
}

export interface CollectionItemInput {
  itemType: "story" | "collection";
  storyId?: string;
  childCollectionId?: string;
  associatedMetadata?: CollectionItemRow["associatedMetadata"];
}

export interface CollectionDetail {
  collection: CollectionRow;
  items: CollectionItemRow[];
}

export interface StoryPickerRow {
  id: string;
  headline: string;
  slug: string | null;
  publishedAt: string | null;
  status: string;
}

export interface SectionRow {
  id: string;
  slug: string;
  name: string;
  landingCollectionId: string | null;
  status: string;
}

export interface AssetRow {
  id: string;
  kind: string;
  storageKey: string;
  cfImagesId: string | null;
  cfStreamId: string | null;
  mime: string | null;
  bytes: number | null;
  focalPoint: { x: number; y: number } | null;
  credit: string | null;
  caption: string | null;
  altText: string | null;
  rights: Record<string, unknown>;
  status: string;
  createdAt: string;
}

export interface MeResponse {
  user: {
    keycloakSubject: string;
    email: string;
    displayName: string;
    staffUserId: string | null;
  };
  publicationId: string;
  assignments: Array<{
    id: string;
    role: string;
    deskId: string | null;
    publicationId: string;
  }>;
  permissions: string[];
  keycloak: {
    subject: string;
    email: string;
    displayName: string;
  };
}

export interface StaffUserRow {
  id: string;
  keycloakSubject: string;
  displayName: string;
  email: string;
  title: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
}

export interface DeskRow {
  id: string;
  publicationId: string;
  slug: string;
  name: string;
  createdAt: string;
}

export interface RoleAssignmentRow {
  id: string;
  userId: string;
  publicationId: string;
  deskId: string | null;
  role: string;
  createdAt: string;
}
