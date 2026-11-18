import { PaymentError } from "./errors";

const PROVIDER_URL = process.env.PAYMENT_PROVIDER_URL ?? "https://api.provider.example/v1";

export async function providerPost<T>(
  path: string,
  body: Record<string, unknown>,
  idempotencyKey: string,
): Promise<T> {
  const res = await fetch(`${PROVIDER_URL}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.PAYMENT_PROVIDER_KEY}`,
      "Idempotency-Key": idempotencyKey,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    throw new PaymentError("provider_error", `Provider answered ${res.status}`, 502);
  }
  return (await res.json()) as T;
}
