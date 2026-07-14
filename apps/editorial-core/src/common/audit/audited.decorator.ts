import { SetMetadata } from "@nestjs/common";

export interface AuditMetadata {
  action: string;
  subjectType: string;
  subjectIdFrom?: "params.id" | "params.storyId" | "body.id" | "response.id" | string;
}

export const AUDIT_METADATA_KEY = "auditMetadata";

export const Audited = (metadata: AuditMetadata) =>
  SetMetadata(AUDIT_METADATA_KEY, metadata);
