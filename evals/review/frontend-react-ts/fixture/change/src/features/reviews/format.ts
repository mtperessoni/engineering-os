const longDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

export function formatDate(iso: string): string {
  return longDate.format(new Date(iso));
}

export function isRecent(iso: string, days = 30): boolean {
  return Date.now() - new Date(iso).getTime() < days * 86_400_000;
}
