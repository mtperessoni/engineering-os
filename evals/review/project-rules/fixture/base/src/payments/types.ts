export interface Payment {
  id: string;
  customerId: string;
  amountCents: number;
  currency: string;
  providerChargeId: string;
  status: "captured" | "voided";
  capturedAt: Date;
}
