import { IsBoolean, IsOptional, IsString, MaxLength } from "class-validator";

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
