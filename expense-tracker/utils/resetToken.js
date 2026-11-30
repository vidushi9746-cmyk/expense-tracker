const crypto = require('node:crypto');

const RESET_TOKEN_TTL_MS = 30 * 60 * 1000;

function createResetToken(now = Date.now()) {
  const token = crypto.randomBytes(32).toString('hex');
  return {
    token,
    tokenHash: hashResetToken(token),
    expiresAt: new Date(now + RESET_TOKEN_TTL_MS)
  };
}

function hashResetToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function isResetTokenExpired(expiresAt, now = Date.now()) {
  const expiry = new Date(expiresAt).getTime();
  return !Number.isFinite(expiry) || expiry <= now;
}

module.exports = { RESET_TOKEN_TTL_MS, createResetToken, hashResetToken, isResetTokenExpired };
