function requireAuth(req, res, next) {
  const userId = req.headers['x-user-id'];
  if (!userId) return res.status(401).json({ error: 'unauthenticated' });
  req.user = { id: userId };
  next();
}

module.exports = { requireAuth };
