const FIND_SQL = 'SELECT id, name, email FROM users WHERE id = $1';

export function findUser(db, id) {
  return db.query(FIND_SQL, [id])[0] ?? null;
}
