const test = require('node:test');
const assert = require('node:assert/strict');
const { validateBudgetInput } = require('../utils/budgetUtils');
const { createResetToken, hashResetToken, isResetTokenExpired, RESET_TOKEN_TTL_MS } = require('../utils/resetToken');
const { createRateLimiter } = require('../middleware/rateLimit');
const { nextMonthlyDate, createOccurrence } = require('../controllers/recurringController');
const { getCurrentUser } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const User = require('../models/User');
const jwt = require('jsonwebtoken');

test('monthly budget validation normalizes fields and rejects invalid periods or precision', () => {
  const valid = validateBudgetInput({ year: '2026', month: '11', category: ' Food ', limitAmount: '80.25' });
  assert.deepEqual(valid.errors, []);
  assert.deepEqual(valid.values, { year: 2026, month: 11, category: 'food', limitAmount: 80.25 });
  assert.match(validateBudgetInput({ year: 1999, month: 13, category: 'unknown', limitAmount: 1 }).errors.join(' '), /year and month/);
  assert.match(validateBudgetInput({ year: 2026, month: 1, category: 'food', limitAmount: 1.234 }).errors.join(' '), /two decimal/);
});

test('password reset tokens are random, stored as hashes, and expire after 30 minutes', () => {
  const now = Date.UTC(2026, 10, 30);
  const first = createResetToken(now);
  const second = createResetToken(now);
  assert.match(first.token, /^[a-f0-9]{64}$/);
  assert.notEqual(first.token, second.token);
  assert.notEqual(first.tokenHash, first.token);
  assert.equal(first.tokenHash, hashResetToken(first.token));
  assert.equal(first.expiresAt.getTime(), now + RESET_TOKEN_TTL_MS);
  assert.equal(isResetTokenExpired(first.expiresAt, now), false);
  assert.equal(isResetTokenExpired(first.expiresAt, now + RESET_TOKEN_TTL_MS), true);
});

test('rate limiter rejects requests after the configured per-key limit and scopes paths', () => {
  const limiter = createRateLimiter({ windowMs: 60_000, max: 2 });
  const headers = {};
  let nextCount = 0;
  function response() {
    return {
      set(name, value) { headers[name] = value; return this; },
      status(code) { this.statusCode = code; return this; },
      json(body) { this.body = body; return this; }
    };
  }
  const req = { ip: '127.0.0.1', baseUrl: '/api/auth', path: '/login' };
  limiter(req, response(), () => { nextCount += 1; });
  limiter(req, response(), () => { nextCount += 1; });
  const blocked = response();
  limiter(req, blocked, () => { nextCount += 1; });
  assert.equal(nextCount, 2);
  assert.equal(blocked.statusCode, 429);
  assert.ok(headers['Retry-After']);
  limiter({ ...req, path: '/register' }, response(), () => { nextCount += 1; });
  assert.equal(nextCount, 3);
});

test('monthly schedule clamps short months and recurring insertion ignores duplicate keys', async () => {
  assert.equal(nextMonthlyDate(new Date('2026-01-31T12:00:00.000Z'), 31).toISOString(), '2026-02-28T12:00:00.000Z');
  const Expense = require('../models/Expense');
  const originalCreate = Expense.create;
  let calls = 0;
  Expense.create = async () => { calls += 1; const error = new Error('duplicate'); error.code = 11000; throw error; };
  try {
    assert.equal(await createOccurrence({ title: 'Rent' }), false);
    assert.equal(calls, 1);
  } finally {
    Expense.create = originalCreate;
  }
});

test('account export returns only profile fields and authVersion invalidates older JWTs', async () => {
  const profile = { _id: '507f1f77bcf86cd799439011', name: 'Vidushi', email: 'v@example.com', authVersion: 1, password: 'must-not-export' };
  let exported;
  getCurrentUser({ user: profile }, { json(value) { exported = value; return value; } });
  assert.deepEqual(exported, { user: { id: profile._id, name: profile.name, email: profile.email } });

  const previousSecret = process.env.JWT_SECRET;
  const previousFindById = User.findById;
  process.env.JWT_SECRET = 'test-secret-for-auth-version';
  User.findById = () => ({ select: async () => profile });
  const makeResponse = () => ({ status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } });
  try {
    const oldReq = { headers: { authorization: `Bearer ${jwt.sign({ id: profile._id, version: 0 }, process.env.JWT_SECRET)}` } };
    const oldRes = makeResponse();
    let oldNext = false;
    await protect(oldReq, oldRes, () => { oldNext = true; });
    assert.equal(oldRes.statusCode, 401);
    assert.equal(oldNext, false);

    const currentReq = { headers: { authorization: `Bearer ${jwt.sign({ id: profile._id, version: 1 }, process.env.JWT_SECRET)}` } };
    const currentRes = makeResponse();
    let currentNext = false;
    await protect(currentReq, currentRes, () => { currentNext = true; });
    assert.equal(currentNext, true);
    assert.equal(currentReq.user, profile);
  } finally {
    User.findById = previousFindById;
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  }
});

test('concurrent password-reset requests can consume a token only once', async () => {
  const { resetPassword } = require('../controllers/authController');
  const originalFindOne = User.findOne;
  const originalFindOneAndUpdate = User.findOneAndUpdate;
  const token = 'a'.repeat(64);
  let available = true;
  let updateCalls = 0;
  User.findOne = (query) => {
    assert.equal(query.passwordResetTokenHash, hashResetToken(token));
    return { select: async () => ({ _id: '507f1f77bcf86cd799439011' }) };
  };
  User.findOneAndUpdate = async (query, update) => {
    updateCalls += 1;
    assert.equal(query.passwordResetTokenHash, hashResetToken(token));
    assert.ok(query.passwordResetExpiresAt.$gt instanceof Date);
    assert.equal(update.$inc.authVersion, 1);
    assert.equal(update.$set.passwordResetTokenHash, null);
    if (!available) return null;
    available = false;
    return { _id: '507f1f77bcf86cd799439011' };
  };
  function makeResponse() {
    return { status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
  }
  const responses = [makeResponse(), makeResponse()];
  try {
    await Promise.all(responses.map((res) => resetPassword({ body: { token, password: 'secure-new-password' } }, res)));
    assert.equal(updateCalls, 2);
    assert.deepEqual(responses.map((res) => res.statusCode || 200).sort(), [200, 400]);
  } finally {
    User.findOne = originalFindOne;
    User.findOneAndUpdate = originalFindOneAndUpdate;
  }
});
