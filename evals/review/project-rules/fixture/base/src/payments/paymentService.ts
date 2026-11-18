import { withTransaction } from "../shared/db";
import { record } from "./audit";
import { PaymentError } from "./errors";
import { findPayment, markVoided } from "./repository";
import type { Payment } from "./types";

export async function getPaymentForCustomer(customerId: string, paymentId: string): Promise<Payment> {
  return withTransaction(async (tx) => {
    const payment = await findPayment(tx, paymentId);
    if (!payment || payment.customerId !== customerId) {
      throw new PaymentError("not_found", "Payment not found", 404);
    }
    return payment;
  });
}

export async function voidPayment(actorId: string, customerId: string, paymentId: string): Promise<void> {
  await withTransaction(async (tx) => {
    const payment = await findPayment(tx, paymentId);
    if (!payment || payment.customerId !== customerId) {
      throw new PaymentError("not_found", "Payment not found", 404);
    }
    if (payment.status !== "captured") {
      throw new PaymentError("invalid_state", "Only captured payments can be voided", 409);
    }
    await markVoided(tx, payment.id);
    await record(tx, { actorId, action: "payment.void", entityType: "payment", entityId: payment.id });
  });
}
