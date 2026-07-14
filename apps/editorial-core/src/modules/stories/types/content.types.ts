/**
 * Content-type field definitions — shared shape for API, validation, and admin forms.
 * Palette types from 03-field-type-library.md.
 */
export const FIELD_TYPES = [
  "text",
  "richtext",
  "number",
  "boolean",
  "date",
  "datetime",
  "select",
  "multi_select",
  "media",
  "story_ref",
  "url",
  "repeater",
] as const;

export type FieldType = (typeof FIELD_TYPES)[number];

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

export interface StorySnapshot {
  headline: string;
  slug: string | null;
  status: string;
  primarySectionId: string | null;
  body: Record<string, unknown>;
  customFields: Record<string, unknown>;
  seo: Record<string, unknown>;
  bylines: Array<{ staffId: string; role: string; position: number }>;
  tagIds: string[];
  relatedStoryIds: string[];
}

export interface StorySeo {
  metaTitle?: string;
  metaDescription?: string;
  canonicalUrl?: string;
  socialTitle?: string;
  socialDescription?: string;
  socialImageAssetId?: string;
  commentsEnabled?: boolean;
}
