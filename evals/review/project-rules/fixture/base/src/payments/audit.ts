import type { Tx } from "../shared/db";

export interface AuditEntry {
  actorId: string;
  action: string;
  entityType: "payment" | "refund";
  entityId: string;
  details?: Record<string, unknown>;
}

export async function record(tx: Tx, entry: AuditEntry): Promise<void> {
  await tx.query(
    `INSERT INTO payment_audit (actor_id, action, entity_type, entity_id, details, created_at)
     VALUES ($1, $2, $3, $4, $5, now())`,
    [entry.actorId, entry.action, entry.entityType, entry.entityId, JSON.stringify(entry.details ?? {})],
  );
}
