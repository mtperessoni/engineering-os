import type { Tx } from "../shared/db";
import type { Currency, Payment, Refund } from "./types";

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
    currency: row.currency as Currency,
    providerChargeId: row.provider_charge_id,
    status: row.status,
    capturedAt: row.captured_at,
  };
}

export async function markVoided(tx: Tx, id: string): Promise<void> {
  await tx.query("UPDATE payments SET status = 'voided' WHERE id = $1", [id]);
}

export async function insertRefund(tx: Tx, refund: Refund): Promise<void> {
  await tx.query(
    `INSERT INTO refunds (id, payment_id, amount_cents, currency, provider_refund_id, created_at)
     VALUES ($1, $2, $3, $4, $5, $6)`,
    [refund.id, refund.paymentId, refund.amountCents, refund.currency, refund.providerRefundId, refund.createdAt],
  );
}
