export type Currency = "USD" | "EUR" | "BRL";

export interface Order {
  id: string;
  customerId: string;
  totalCents: number;
  currency: Currency;
  createdAt: Date;
}
