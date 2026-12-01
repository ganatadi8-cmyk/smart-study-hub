const { query } = require('../config/db');
const { verifyJwt } = require('../utils/auth');

const roles = new Set(['Student', 'Faculty', 'Admin']);

const verifyToken = async (req, res, next) => {
  const match = /^Bearer ([^\s]+)$/.exec(req.headers.authorization || '');
  if (!match) return res.status(401).json({ error: 'Please sign in.' });

  try {
    const decoded = verifyJwt(match[1]);
    const result = await query(
      'SELECT id, name, email, role, email_verified, token_version FROM users WHERE id = $1',
      [decoded.sub]
    );
    const user = result.rows[0];
    if (!user || Number(user.token_version) !== Number(decoded.tv ?? 0)) {
      return res.status(401).json({ error: 'Your session is invalid or expired. Please sign in again.' });
    }
    req.user = {
      uid: user.id,
      name: user.name,
      email: user.email,
      role: roles.has(user.role) ? user.role : 'Student',
      email_verified: Boolean(user.email_verified),
    };
    next();
  } catch {
    res.status(401).json({ error: 'Your session is invalid or expired. Please sign in again.' });
  }
};

const requireRoles = (...allowed) => (req, res, next) => {
  if (!allowed.includes(req.user?.role)) {
    return res.status(403).json({ error: 'You do not have permission for this action.' });
  }
  next();
};

const requireVerifiedEmail = (req, res, next) => {
  if (!req.user?.email_verified) {
    return res.status(403).json({ error: 'Verify your email before using this feature.' });
  }
  next();
};

module.exports = { verifyToken, requireRoles, requireVerifiedEmail };
