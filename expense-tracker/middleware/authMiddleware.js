const jwt = require('jsonwebtoken');
const User = require('../models/User');

async function protect(req, res, next) {
  const authorization = req.headers.authorization || '';
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) return res.status(401).json({ message: 'Please sign in to continue.' });
  if (!process.env.JWT_SECRET) {
    console.error('JWT_SECRET is not configured.');
    return res.status(500).json({ message: 'Authentication is temporarily unavailable.' });
  }

  try {
    const decoded = jwt.verify(match[1], process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('_id name email authVersion');
    if (!user) return res.status(401).json({ message: 'Your session is no longer valid. Please sign in again.' });
    if ((decoded.version || 0) !== (user.authVersion || 0)) return res.status(401).json({ message: 'Your session is no longer valid. Please sign in again.' });
    req.user = user;
    return next();
  } catch (error) {
    return res.status(401).json({ message: 'Your session is invalid or has expired. Please sign in again.' });
  }
}

module.exports = { protect };
