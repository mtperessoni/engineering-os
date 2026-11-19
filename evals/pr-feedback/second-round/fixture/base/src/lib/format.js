// UTC calendar date, YYYY-MM-DD: the format every export of this service uses.
export function formatDate(date) {
  return date.toISOString().slice(0, 10);
}

export function formatMoney(cents) {
  const abs = Math.abs(cents);
  return `${cents < 0 ? '-' : ''}${Math.floor(abs / 100)},${String(abs % 100).padStart(2, '0')}`;
}
