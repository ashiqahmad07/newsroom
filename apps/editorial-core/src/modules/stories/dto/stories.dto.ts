import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from "class-validator";
import { Type } from "class-transformer";
import { FIELD_TYPES } from "../types/content.types";

export class FieldDefinitionDto {
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  name!: string;

  @IsIn(FIELD_TYPES)
  type!: (typeof FIELD_TYPES)[number];

  @IsString()
  @MinLength(1)
  @MaxLength(200)
  label!: string;

  @IsOptional()
  @IsBoolean()
  required?: boolean;

  @IsOptional()
  @IsBoolean()
  queryable?: boolean;

  @IsOptional()
  @IsObject()
  options?: Record<string, unknown>;
}

export class ContentTypeDefinitionDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => FieldDefinitionDto)
  fields!: FieldDefinitionDto[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allowedBlocks?: string[];

  @IsOptional()
  @IsString()
  template?: string;
}

export class CreateContentTypeDto {
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  slug!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(200)
  label!: string;

  @ValidateNested()
  @Type(() => ContentTypeDefinitionDto)
  definition!: ContentTypeDefinitionDto;
}

export class NewContentTypeVersionDto {
  @ValidateNested()
  @Type(() => ContentTypeDefinitionDto)
  definition!: ContentTypeDefinitionDto;
}

export class StoryBylineDto {
  @IsUUID()
  staffId!: string;

  @IsOptional()
  @IsString()
  role?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  position?: number;
}

export class CreateStoryDto {
  @IsUUID()
  contentTypeId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  headline?: string;
}

export class AutosaveStoryDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  headline?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  slug?: string;

  @IsOptional()
  @IsObject()
  body?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  customFields?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  seo?: Record<string, unknown>;

  @IsOptional()
  @ValidateIf((_, v) => v !== null && v !== undefined)
  @IsUUID()
  primarySectionId?: string | null;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => StoryBylineDto)
  bylines?: StoryBylineDto[];

  @IsOptional()
  @IsArray()
  @IsUUID("4", { each: true })
  tagIds?: string[];

  @IsOptional()
  @IsArray()
  @IsUUID("4", { each: true })
  relatedStoryIds?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(500)
  versionNote?: string;
}

export class RollbackStoryDto {
  @IsInt()
  @Min(1)
  version!: number;
}

export class BulkDeleteStoriesDto {
  @IsArray()
  @IsUUID("4", { each: true })
  ids!: string[];
}
