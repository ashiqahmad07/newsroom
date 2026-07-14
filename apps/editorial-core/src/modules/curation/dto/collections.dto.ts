import {
  IsArray,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateNested,
} from "class-validator";
import { Type } from "class-transformer";

export class CollectionRulesDto {
  @IsOptional()
  @IsUUID()
  sectionId?: string;

  @IsOptional()
  @IsArray()
  @IsUUID("4", { each: true })
  tagIds?: string[];

  @IsOptional()
  @IsIn(["publishedAt", "updatedAt"])
  sort?: "publishedAt" | "updatedAt";

  @IsOptional()
  @IsInt()
  limit?: number;
}

export class CreateCollectionDto {
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  slug!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name!: string;

  @IsOptional()
  @IsIn(["manual", "automated"])
  type?: "manual" | "automated";

  @IsOptional()
  @ValidateNested()
  @Type(() => CollectionRulesDto)
  rules?: CollectionRulesDto;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

export class UpdateCollectionDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsIn(["manual", "automated"])
  type?: "manual" | "automated";

  @IsOptional()
  @ValidateNested()
  @Type(() => CollectionRulesDto)
  rules?: CollectionRulesDto | null;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;

  @IsOptional()
  @IsIn(["active", "archived"])
  status?: "active" | "archived";
}

export class CollectionItemMetadataDto {
  @IsOptional()
  @IsString()
  layout?: string;

  @IsOptional()
  @IsObject()
  options?: Record<string, unknown>;

  @IsOptional()
  @IsInt()
  storyLimit?: number;

  @IsOptional()
  nestedLimit?: Array<number | null>;
}

export class CollectionItemInputDto {
  @IsIn(["story", "collection"])
  itemType!: "story" | "collection";

  @IsOptional()
  @IsUUID()
  storyId?: string;

  @IsOptional()
  @IsUUID()
  childCollectionId?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => CollectionItemMetadataDto)
  associatedMetadata?: CollectionItemMetadataDto;
}

export class ReplaceCollectionItemsDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CollectionItemInputDto)
  items!: CollectionItemInputDto[];
}
