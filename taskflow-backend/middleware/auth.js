const jwt = require('jsonwebtoken');
const db = require('../db');

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'No token provided' });
    }

    const token = authHeader.slice(7);
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Check if token has been revoked (logout)
    const revoked = await db.query(
      'SELECT 1 FROM revoked_tokens WHERE jti = $1', [decoded.jti]
    );
    if (revoked.rows.length > 0) {
      return res.status(401).json({ error: 'Token revoked' });
    }

    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin only' });
  next();
}

function requireElevated(req, res, next) {
  if (req.user.role !== 'admin' && req.user.role !== 'manager') {
    return res.status(403).json({ error: 'Managers and admins only' });
  }
  next();
}

module.exports = { authenticate, requireAdmin, requireElevated };
