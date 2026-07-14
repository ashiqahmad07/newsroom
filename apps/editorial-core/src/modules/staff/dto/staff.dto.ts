import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
} from "class-validator";
import { STAFF_ROLES } from "../../../common/constants";

export class CreateStaffUserDto {
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  keycloakSubject!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(200)
  displayName!: string;

  @IsEmail()
  email!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;
}

export class UpdateStaffUserDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  displayName?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsIn(["active", "suspended", "departed"])
  status?: "active" | "suspended" | "departed";
}

export class CreateDeskDto {
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  slug!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name!: string;
}

export class CreateRoleAssignmentDto {
  @IsUUID()
  userId!: string;

  @IsOptional()
  @IsUUID()
  deskId?: string;

  @IsIn(STAFF_ROLES)
  role!: (typeof STAFF_ROLES)[number];
}
