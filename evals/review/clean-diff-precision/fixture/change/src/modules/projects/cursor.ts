import { assertNever } from '../../shared/assert';

export type CursorPosition = {
  createdAt: string;
  id: string;
};

export type CursorFailure = 'unreadable' | 'bad_shape';

export type DecodeResult =
  | { ok: true; position: CursorPosition }
  | { ok: false; reason: CursorFailure };

export function encodeCursor(position: CursorPosition): string {
  const payload = JSON.stringify([position.createdAt, position.id]);
  return Buffer.from(payload, 'utf8').toString('base64url');
}

export function decodeCursor(raw: string): DecodeResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(raw, 'base64url').toString('utf8'));
  } catch {
    return { ok: false, reason: 'unreadable' };
  }
  if (
    !Array.isArray(parsed) ||
    parsed.length !== 2 ||
    typeof parsed[0] !== 'string' ||
    typeof parsed[1] !== 'string'
  ) {
    return { ok: false, reason: 'bad_shape' };
  }
  return { ok: true, position: { createdAt: parsed[0], id: parsed[1] } };
}

export function describeCursorFailure(reason: CursorFailure): string {
  switch (reason) {
    case 'unreadable':
      return 'cursor is not a token this API issued';
    case 'bad_shape':
      return 'cursor does not point at a project';
    default:
      return assertNever(reason);
  }
}
