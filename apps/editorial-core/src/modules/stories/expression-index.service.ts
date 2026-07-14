import { Inject, Injectable, Logger } from "@nestjs/common";
import { sql } from "drizzle-orm";
import { DRIZZLE } from "../../database/database.constants";
import type { AppDatabase } from "../../database/database.module";
import type { FieldDefinition } from "./types/content.types";

@Injectable()
export class ExpressionIndexService {
  private readonly logger = new Logger(ExpressionIndexService.name);

  constructor(@Inject(DRIZZLE) private readonly db: AppDatabase) {}

  /**
   * Creates online expression indexes for queryable custom fields.
   * Uses CONCURRENTLY outside a transaction (raw SQL).
   */
  async ensureQueryableIndexes(fields: FieldDefinition[]): Promise<void> {
    for (const field of fields) {
      if (!field.queryable) continue;
      const indexName = `idx_stories_cf_${sanitize(field.name)}`;
      const expr = this.expressionFor(field);
      if (!expr) continue;

      const ddl = `
        CREATE INDEX CONCURRENTLY IF NOT EXISTS ${indexName}
        ON stories.stories (${expr})
        WHERE custom_fields ? '${escapeLiteral(field.name)}'
      `;

      try {
        await this.db.execute(sql.raw(ddl));
        this.logger.log(`Ensured expression index ${indexName}`);
      } catch (err) {
        this.logger.warn(`Index ${indexName} skipped: ${String(err)}`);
      }
    }
  }

  private expressionFor(field: FieldDefinition): string | null {
    switch (field.type) {
      case "number":
        return `((custom_fields->>'${escapeLiteral(field.name)}')::numeric)`;
      case "boolean":
        return `((custom_fields->>'${escapeLiteral(field.name)}')::boolean)`;
      case "date":
        return `((custom_fields->>'${escapeLiteral(field.name)}')::date)`;
      case "datetime":
        return `((custom_fields->>'${escapeLiteral(field.name)}')::timestamptz)`;
      case "text":
      case "select":
      case "media":
      case "story_ref":
        return `(custom_fields->>'${escapeLiteral(field.name)}')`;
      default:
        return null;
    }
  }
}

function sanitize(name: string): string {
  return name.replace(/[^a-zA-Z0-9_]/g, "_").toLowerCase();
}

function escapeLiteral(value: string): string {
  return value.replace(/'/g, "''");
}
