import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../shared/db", () => ({
  withTransaction: async (fn: (tx: unknown) => unknown) => fn({}),
}));

vi.mock("./repository", () => ({
  findPayment: vi.fn(),
  insertRefund: vi.fn(),
}));

import { createRefund } from "./refundService";
import { findPayment, insertRefund } from "./repository";

const fetchMock = vi.fn();

beforeEach(() => {
  vi.resetAllMocks();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});

describe("createRefund", () => {
  it("refunds a captured payment through the provider and stores the refund", async () => {
    vi.mocked(findPayment).mockResolvedValue({
      id: "pay_1",
      customerId: "cus_1",
      amountCents: 5000,
      currency: "USD",
      providerChargeId: "ch_1",
      status: "captured",
      capturedAt: new Date("2025-01-10T10:00:00Z"),
    });
    fetchMock.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ id: "re_1" }),
    });

    const refund = await createRefund({ paymentId: "pay_1", amount: 12.5 });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(refund.paymentId).toBe("pay_1");
    expect(refund.providerRefundId).toBe("re_1");
    expect(insertRefund).toHaveBeenCalledWith(expect.anything(), refund);
  });
});
