/** The seeded orders; amounts are in cents, times in UTC. */
export const ORDERS = [
  { id: 1001, customer: 'Ana Prado', status: 'paid', totalCents: 12990, paidAt: '2026-03-09T15:20:00Z' },
  { id: 1002, customer: 'Bruno Lima', status: 'pending', totalCents: 4500, paidAt: null },
  { id: 1003, customer: 'Carla Dias', status: 'paid', totalCents: 100000, paidAt: '2026-03-10T01:30:00Z' },
  { id: 1004, customer: 'Davi Rocha', status: 'refunded', totalCents: 7990, paidAt: '2026-03-08T12:00:00Z' },
  { id: 1005, customer: 'Elisa Nunes', status: 'paid', totalCents: 3705, paidAt: '2026-03-11T18:45:00Z' },
];
