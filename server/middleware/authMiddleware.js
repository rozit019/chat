const jwt = require('jsonwebtoken');

const JWT_SECRET = () => process.env.JWT_SECRET || 'dev_secret_change_me_123456789';

function signToken(user) {
  return jwt.sign({ id: String(user._id), email: user.email, name: user.name }, JWT_SECRET(), { expiresIn: '30d' });
}

function authRequired(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Please login first' });
  try {
    req.user = jwt.verify(token, JWT_SECRET());
    next();
  } catch {
    return res.status(401).json({ error: 'Session expired. Please login again.' });
  }
}

function verifyToken(token) {
  return jwt.verify(token, JWT_SECRET());
}

module.exports = { signToken, authRequired, verifyToken };
