import {
  IsIn,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  Max,
} from "class-validator";

export class CreateAssetDto {
  @IsIn(["image", "video", "audio", "file"])
  kind!: "image" | "video" | "audio" | "file";

  @IsOptional()
  @IsString()
  mime?: string;

  @IsOptional()
  @IsString()
  filename?: string;
}

export class UpdateAssetDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  credit?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  caption?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  altText?: string | null;

  @IsOptional()
  @IsObject()
  rights?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  focalPoint?: { x: number; y: number } | null;
}

export class FocalPointDto {
  @IsNumber()
  @Min(0)
  @Max(1)
  x!: number;

  @IsNumber()
  @Min(0)
  @Max(1)
  y!: number;
}
