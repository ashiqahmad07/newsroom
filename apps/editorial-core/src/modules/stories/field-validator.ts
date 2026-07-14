import { BadRequestException } from "@nestjs/common";
import type {
  ContentTypeDefinition,
  FieldDefinition,
  FieldType,
} from "./types/content.types";

export interface FieldValidationError {
  field: string;
  message: string;
}

export interface ValidateCustomFieldsOptions {
  /** When false, skip required-empty checks (used for draft autosave). Default true. */
  requireRequired?: boolean;
}

export function validateCustomFields(
  definition: ContentTypeDefinition,
  customFields: Record<string, unknown>,
  options: ValidateCustomFieldsOptions = {},
): FieldValidationError[] {
  const requireRequired = options.requireRequired !== false;
  const errors: FieldValidationError[] = [];
  const fieldMap = new Map(definition.fields.map((f) => [f.name, f]));

  for (const field of definition.fields) {
    const value = customFields[field.name];
    if (field.required && (value === undefined || value === null || value === "")) {
      if (requireRequired) {
        errors.push({ field: field.name, message: "Required field is missing" });
      }
      continue;
    }
    if (value === undefined || value === null) {
      continue;
    }
    const fieldError = validateFieldValue(field, value);
    if (fieldError) {
      errors.push({ field: field.name, message: fieldError });
    }
  }

  for (const key of Object.keys(customFields)) {
    if (!fieldMap.has(key)) {
      errors.push({ field: key, message: "Unknown field for this content type version" });
    }
  }

  return errors;
}

function validateFieldValue(field: FieldDefinition, value: unknown): string | null {
  switch (field.type as FieldType) {
    case "text":
      return validateText(value, field);
    case "number":
      return validateNumber(value, field);
    case "boolean":
      return typeof value === "boolean" ? null : "Must be a boolean";
    case "date":
    case "datetime":
      return typeof value === "string" && !Number.isNaN(Date.parse(value))
        ? null
        : "Must be a valid ISO date string";
    case "select":
      return validateSelect(value, field);
    case "multi_select":
      return validateMultiSelect(value, field);
    case "media":
    case "story_ref":
      return typeof value === "string" && isUuid(value) ? null : "Must be a valid UUID";
    case "url":
      return validateUrl(value, field);
    case "richtext":
      return isProseMirrorDoc(value) ? null : "Must be a ProseMirror document";
    case "repeater":
      return validateRepeater(value, field);
    default:
      return `Unsupported field type: ${field.type}`;
  }
}

function validateText(value: unknown, field: FieldDefinition): string | null {
  if (typeof value !== "string") return "Must be a string";
  const minLen = numOpt(field, "minLen");
  const maxLen = numOpt(field, "maxLen");
  if (minLen !== undefined && value.length < minLen) {
    return `Minimum length is ${minLen}`;
  }
  if (maxLen !== undefined && value.length > maxLen) {
    return `Maximum length is ${maxLen}`;
  }
  const regex = field.options?.regex;
  if (typeof regex === "string" && !new RegExp(regex).test(value)) {
    return "Value does not match required pattern";
  }
  return null;
}

function validateNumber(value: unknown, field: FieldDefinition): string | null {
  if (typeof value !== "number" || Number.isNaN(value)) return "Must be a number";
  const min = numOpt(field, "min");
  const max = numOpt(field, "max");
  const step = numOpt(field, "step");
  if (min !== undefined && value < min) return `Minimum value is ${min}`;
  if (max !== undefined && value > max) return `Maximum value is ${max}`;
  if (step !== undefined && step > 0) {
    const base = min ?? 0;
    const remainder = Math.abs((value - base) % step);
    if (remainder > 1e-9 && Math.abs(remainder - step) > 1e-9) {
      return `Value must be a multiple of ${step}`;
    }
  }
  return null;
}

function validateSelect(value: unknown, field: FieldDefinition): string | null {
  if (typeof value !== "string") return "Must be a string";
  const options = field.options?.options;
  if (!Array.isArray(options)) return null;
  const allowed = options
    .filter((o): o is { value: string } => isRecord(o) && typeof o.value === "string")
    .map((o) => o.value);
  return allowed.includes(value) ? null : "Invalid option";
}

function validateMultiSelect(value: unknown, field: FieldDefinition): string | null {
  if (!Array.isArray(value) || !value.every((v) => typeof v === "string")) {
    return "Must be an array of strings";
  }
  const options = field.options?.options;
  if (!Array.isArray(options)) return null;
  const allowed = new Set(
    options
      .filter((o): o is { value: string } => isRecord(o) && typeof o.value === "string")
      .map((o) => o.value),
  );
  for (const item of value) {
    if (!allowed.has(item)) return `Invalid option: ${item}`;
  }
  return null;
}

function validateUrl(value: unknown, field: FieldDefinition): string | null {
  if (typeof value !== "string") return "Must be a URL string";
  try {
    const url = new URL(value);
    const allowedDomains = field.options?.allowedDomains;
    if (Array.isArray(allowedDomains)) {
      const host = url.hostname;
      const ok = allowedDomains.some(
        (d) => typeof d === "string" && (host === d || host.endsWith(`.${d}`)),
      );
      if (!ok) return "Domain not allowed";
    }
    return null;
  } catch {
    return "Invalid URL";
  }
}

function validateRepeater(value: unknown, field: FieldDefinition): string | null {
  if (!Array.isArray(value)) return "Must be an array";
  const nested = field.options?.fields;
  if (!Array.isArray(nested)) return null;
  const nestedFields = nested.filter((f): f is FieldDefinition => isFieldDefinition(f));
  const minItems = numOpt(field, "minItems");
  const maxItems = numOpt(field, "maxItems");
  if (minItems !== undefined && value.length < minItems) {
    return `Minimum ${minItems} items required`;
  }
  if (maxItems !== undefined && value.length > maxItems) {
    return `Maximum ${maxItems} items allowed`;
  }
  for (let i = 0; i < value.length; i++) {
    const item = value[i];
    if (!isRecord(item)) return `Item ${i} must be an object`;
    for (const nf of nestedFields) {
      const err = validateFieldValue(nf, item[nf.name]);
      if (err) return `Item ${i}.${nf.name}: ${err}`;
    }
  }
  return null;
}

export function assertValidCustomFields(
  definition: ContentTypeDefinition,
  customFields: Record<string, unknown>,
  options?: ValidateCustomFieldsOptions,
): void {
  const errors = validateCustomFields(definition, customFields, options);
  if (errors.length > 0) {
    throw new BadRequestException({ message: "Custom field validation failed", errors });
  }
}

function isProseMirrorDoc(value: unknown): boolean {
  return isRecord(value) && value.type === "doc" && Array.isArray(value.content);
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
}

function numOpt(field: FieldDefinition, key: string): number | undefined {
  const v = field.options?.[key];
  return typeof v === "number" ? v : undefined;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isFieldDefinition(value: unknown): value is FieldDefinition {
  return (
    isRecord(value) &&
    typeof value.name === "string" &&
    typeof value.type === "string" &&
    typeof value.label === "string"
  );
}
