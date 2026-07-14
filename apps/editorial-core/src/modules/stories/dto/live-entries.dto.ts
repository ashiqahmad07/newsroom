import {
  IsBoolean,
  IsObject,
  IsOptional,
  IsString,
} from "class-validator";

export class CreateLiveEntryDto {
  @IsObject()
  body!: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  pinned?: boolean;

  @IsOptional()
  @IsBoolean()
  keyEvent?: boolean;

  /** When true, publish immediately (outbox in same txn). Default true. */
  @IsOptional()
  @IsBoolean()
  publish?: boolean;
}

export class UpdateLiveEntryDto {
  @IsOptional()
  @IsObject()
  body?: Record<string, unknown>;

  @IsOptional()
  @IsBoolean()
  pinned?: boolean;

  @IsOptional()
  @IsBoolean()
  keyEvent?: boolean;

  @IsOptional()
  @IsString()
  status?: "draft" | "published" | "deleted";
}

export class LivePresenceDto {
  @IsOptional()
  @IsString()
  displayName?: string;
}
