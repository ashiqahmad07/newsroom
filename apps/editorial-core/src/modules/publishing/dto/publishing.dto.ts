import {
  IsBoolean,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from "class-validator";

export class SubmitStoryDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class PublishStoryDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;

  @IsOptional()
  @IsBoolean()
  commentsEnabled?: boolean;
}

/** review → draft; note is required (internal feedback). */
export class RejectStoryDto {
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  note!: string;
}
