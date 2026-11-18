import { Router } from "express";
import { refundRoutes } from "./refundRoutes";
import { paymentRoutes } from "./routes";

export const paymentsRouter = Router();
paymentsRouter.use(paymentRoutes);
paymentsRouter.use(refundRoutes);

export type { Payment, Refund } from "./types";
