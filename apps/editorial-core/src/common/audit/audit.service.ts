import { Inject, Injectable } from "@nestjs/common";
import { DRIZZLE } from "../../database/database.constants";
import type { AppDatabase } from "../../database/database.module";
import { events } from "../../database/schema/audit";

export interface AuditWriteInput {
  publicationId: string | null;
  actorType: "staff" | "system";
  actorId: string | null;
  action: string;
  subjectType: string;
  subjectId: string | null;
  context?: Record<string, unknown>;
}

@Injectable()
export class AuditService {
  constructor(@Inject(DRIZZLE) private readonly db: AppDatabase) {}

  async record(input: AuditWriteInput): Promise<void> {
    await this.db.insert(events).values({
      publicationId: input.publicationId,
      actorType: input.actorType,
      actorId: input.actorId,
      action: input.action,
      subjectType: input.subjectType,
      subjectId: input.subjectId,
      context: input.context ?? {},
    });
  }
}
