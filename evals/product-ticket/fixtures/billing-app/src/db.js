// In-memory store shared by the services. Ids are sequential strings.
export function createDb() {
  let seq = 1000;
  return {
    customers: new Map(),
    invoices: new Map(),
    payments: new Map(),
    nextId: () => String(++seq),
  };
}
