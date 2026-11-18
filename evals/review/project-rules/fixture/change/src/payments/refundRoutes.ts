import { Router } from "express";
import { PaymentError, sendPaymentError } from "./errors";
import { createRefund } from "./refundService";

export const refundRoutes = Router();

refundRoutes.post("/payments/:id/refunds", async (req, res) => {
  try {
    const amount = Number(req.body?.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new PaymentError("invalid_amount", "amount must be a positive number", 400);
    }
    const refund = await createRefund({ paymentId: req.params.id as string, amount });
    res.status(201).json(refund);
  } catch (err) {
    sendPaymentError(res, err);
  }
});
