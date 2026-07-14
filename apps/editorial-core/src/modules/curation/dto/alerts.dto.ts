import {
  Equals,
  IsIn,
  IsISO8601,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from "class-validator";

export class CreateAlertDto {
  @IsString()
  @MinLength(1)
  @MaxLength(280)
  headline!: string;

  @IsIn(["flash", "breaking", "developing"])
  level!: "flash" | "breaking" | "developing";

  @IsOptional()
  @IsString()
  @MaxLength(2048)
  url?: string;

  @IsOptional()
  @IsISO8601()
  expiresAt?: string;
}

export class UpdateAlertDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(280)
  headline?: string;

  @IsOptional()
  @IsIn(["flash", "breaking", "developing"])
  level?: "flash" | "breaking" | "developing";

  @IsOptional()
  @IsString()
  @MaxLength(2048)
  url?: string | null;

  @IsOptional()
  @IsISO8601()
  expiresAt?: string | null;
}

export class SendAlertDto {
  /** Client must send confirmed=true after the confirm modal (friction). */
  @Equals(true)
  confirmed!: true;

  @IsOptional()
  @IsString()
  note?: string;
}
