export const ROLES = Object.freeze(['customer', 'admin']);

export function requireRole(user, role) {
  if (!user) throw Object.assign(new Error('not signed in'), { status: 401 });
  if (user.role !== role) throw Object.assign(new Error(`requires role ${role}`), { status: 403 });
}
