import type { Response } from "express";

export type PaymentErrorCode =
  | "not_found"
  | "invalid_state"
  | "invalid_amount"
  | "provider_error";

export class PaymentError extends Error {
  constructor(
    readonly code: PaymentErrorCode,
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "PaymentError";
  }
}

export function sendPaymentError(res: Response, err: unknown): void {
  if (err instanceof PaymentError) {
    res.status(err.status).json({ error: err.code, message: err.message });
    return;
  }
  res.status(500).json({ error: "internal", message: "Unexpected error" });
}
