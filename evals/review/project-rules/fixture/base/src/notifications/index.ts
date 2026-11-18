export interface EmailMessage {
  to: string;
  subject: string;
  body: string;
}

const outbox: EmailMessage[] = [];

export function queueEmail(message: EmailMessage): void {
  outbox.push(message);
}

export function drainOutbox(): EmailMessage[] {
  return outbox.splice(0, outbox.length);
}
