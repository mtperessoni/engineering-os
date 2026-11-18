export type Currency = "USD" | "EUR" | "BRL";

export interface Payment {
  id: string;
  customerId: string;
  amountCents: number;
  currency: Currency;
  providerChargeId: string;
  status: "captured" | "voided";
  capturedAt: Date;
}

export interface RefundInput {
  paymentId: string;
  amount: number;
}

export interface Refund {
  id: string;
  paymentId: string;
  // Integer cents: float dollars drift (0.1 + 0.2) and the provider rejects fractional units.
  amountCents: number;
  currency: Currency;
  providerRefundId: string;
  createdAt: Date;
}
