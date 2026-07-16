import { IsOptional, IsString, IsUUID, MaxLength, MinLength } from "class-validator";

export class CreateStoryNoteDto {
  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  body!: string;

  @IsOptional()
  @IsUUID()
  parentId?: string;
}

export class UpdateStoryNoteDto {
  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  body!: string;
}
