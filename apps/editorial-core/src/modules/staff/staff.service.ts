import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import { asc, desc, eq } from "drizzle-orm";
import { DRIZZLE } from "../../database/database.constants";
import type { AppDatabase } from "../../database/database.module";
import { desks, roleAssignments, users } from "../../database/schema/staff";
import type {
  CreateDeskDto,
  CreateRoleAssignmentDto,
  CreateStaffUserDto,
  UpdateStaffUserDto,
} from "./dto/staff.dto";

@Injectable()
export class StaffService {
  constructor(@Inject(DRIZZLE) private readonly db: AppDatabase) {}

  listUsers() {
    return this.db.select().from(users).orderBy(desc(users.createdAt));
  }

  async createUser(dto: CreateStaffUserDto, _publicationId: string) {
    const [created] = await this.db
      .insert(users)
      .values({
        keycloakSubject: dto.keycloakSubject,
        displayName: dto.displayName,
        email: dto.email,
        title: dto.title,
        status: "active",
      })
      .returning();
    return created;
  }

  async updateUser(id: string, dto: UpdateStaffUserDto) {
    const [updated] = await this.db
      .update(users)
      .set({
        ...dto,
        updatedAt: new Date(),
      })
      .where(eq(users.id, id))
      .returning();

    if (!updated) {
      throw new NotFoundException("Staff user not found");
    }
    return updated;
  }

  listDesks(publicationId: string) {
    return this.db
      .select()
      .from(desks)
      .where(eq(desks.publicationId, publicationId))
      .orderBy(asc(desks.name));
  }

  async createDesk(dto: CreateDeskDto, publicationId: string) {
    const [created] = await this.db
      .insert(desks)
      .values({
        publicationId,
        slug: dto.slug,
        name: dto.name,
      })
      .returning();
    return created;
  }

  listRoleAssignments(publicationId: string) {
    return this.db
      .select()
      .from(roleAssignments)
      .where(eq(roleAssignments.publicationId, publicationId))
      .orderBy(desc(roleAssignments.createdAt));
  }

  async createRoleAssignment(dto: CreateRoleAssignmentDto, publicationId: string) {
    const [created] = await this.db
      .insert(roleAssignments)
      .values({
        userId: dto.userId,
        publicationId,
        deskId: dto.deskId ?? null,
        role: dto.role,
      })
      .returning();
    return created;
  }

  async deleteRoleAssignment(id: string) {
    const [deleted] = await this.db
      .delete(roleAssignments)
      .where(eq(roleAssignments.id, id))
      .returning();

    if (!deleted) {
      throw new NotFoundException("Role assignment not found");
    }
    return { id: deleted.id, deleted: true };
  }
}
