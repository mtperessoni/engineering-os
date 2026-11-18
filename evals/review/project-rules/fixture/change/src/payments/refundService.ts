import { randomUUID } from "node:crypto";
import { withTransaction } from "../shared/db";
import { PaymentError } from "./errors";
import { findPayment, insertRefund } from "./repository";
import type { Refund, RefundInput } from "./types";

const PROVIDER_URL = process.env.PAYMENT_PROVIDER_URL ?? "https://api.provider.example/v1";

interface ProviderRefund {
  id: string;
}

export async function createRefund(input: RefundInput): Promise<Refund> {
  return withTransaction(async (tx) => {
    // Look up the payment being refunded
    const payment = await findPayment(tx, input.paymentId);
    if (!payment) {
      throw new PaymentError("not_found", "Payment not found", 404);
    }
    if (payment.status !== "captured") {
      throw new PaymentError("invalid_state", "Only captured payments can be refunded", 409);
    }

    // Round the requested amount to two decimals
    const amount = Number(input.amount.toFixed(2));

    // Ask the provider to refund the charge
    const res = await fetch(`${PROVIDER_URL}/refunds`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.PAYMENT_PROVIDER_KEY}`,
      },
      body: JSON.stringify({ charge: payment.providerChargeId, amount }),
    });
    if (!res.ok) {
      throw new PaymentError("provider_error", `Provider answered ${res.status}`, 502);
    }
    const providerRefund = (await res.json()) as ProviderRefund;

    // Save the refund
    const refund: Refund = {
      id: randomUUID(),
      paymentId: payment.id,
      amountCents: amount,
      currency: payment.currency,
      providerRefundId: providerRefund.id,
      createdAt: new Date(),
    };
    await insertRefund(tx, refund);

    // Return the refund
    return refund;
  });
}
