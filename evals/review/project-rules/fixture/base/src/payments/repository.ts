import type { Tx } from "../shared/db";
import type { Payment } from "./types";

interface PaymentRow {
  id: string;
  customer_id: string;
  amount_cents: number;
  currency: string;
  provider_charge_id: string;
  status: "captured" | "voided";
  captured_at: Date;
}

export async function findPayment(tx: Tx, id: string): Promise<Payment | null> {
  const rows = await tx.query<PaymentRow>("SELECT * FROM payments WHERE id = $1", [id]);
  const row = rows[0];
  if (!row) return null;
  return {
    id: row.id,
    customerId: row.customer_id,
    amountCents: row.amount_cents,
    currency: row.currency,
    providerChargeId: row.provider_charge_id,
    status: row.status,
    capturedAt: row.captured_at,
  };
}

export async function markVoided(tx: Tx, id: string): Promise<void> {
  await tx.query("UPDATE payments SET status = 'voided' WHERE id = $1", [id]);
}
