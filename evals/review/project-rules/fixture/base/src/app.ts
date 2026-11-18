import express from "express";
import { requireAuth } from "./shared/auth";
import { paymentsRouter } from "./payments";

export const app = express();

app.use(express.json());
app.use(requireAuth);
app.use(paymentsRouter);

app.use((_req, res) => {
  res.status(404).json({ error: "not_found", message: "Route not found" });
});
