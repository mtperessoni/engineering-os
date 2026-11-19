export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// A user reads and writes only their own data.
export function assertOwner(req, userId) {
  if (!req.user || String(req.user.id) !== String(userId)) throw new HttpError(403, 'forbidden');
}
