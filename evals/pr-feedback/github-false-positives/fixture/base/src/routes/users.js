import { assertOwner } from '../auth.js';
import { findUser } from '../services/users.js';

export function getUser(req, db) {
  assertOwner(req, req.params.id);
  return findUser(db, req.params.id);
}
