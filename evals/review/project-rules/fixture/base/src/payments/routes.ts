import { Router } from "express";
import { sendPaymentError } from "./errors";
import { getPaymentForCustomer, voidPayment } from "./paymentService";

export const paymentRoutes = Router();

paymentRoutes.get("/payments/:id", async (req, res) => {
  try {
    const user = req.user!;
    const payment = await getPaymentForCustomer(user.id, req.params.id as string);
    res.json(payment);
  } catch (err) {
    sendPaymentError(res, err);
  }
});

paymentRoutes.post("/payments/:id/void", async (req, res) => {
  try {
    const user = req.user!;
    await voidPayment(user.id, user.id, req.params.id as string);
    res.status(204).end();
  } catch (err) {
    sendPaymentError(res, err);
  }
});
