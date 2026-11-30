const User = require('../models/User');
const Expense = require('../models/Expense');
const Budget = require('../models/Budget');
const RecurringRule = require('../models/RecurringRule');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { createResetToken, hashResetToken } = require('../utils/resetToken');
const mongoose = require('mongoose');
const nodemailer = require('nodemailer');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESET_MESSAGE = 'If an account exists for that address, password-reset instructions will be sent.';

function createToken(userId, authVersion = 0) {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not configured.');
  return jwt.sign({ id: userId, version: authVersion || 0 }, process.env.JWT_SECRET, { expiresIn: '7d' });
}

function handleAuthError(res, error) {
  if (error.code === 11000) return res.status(409).json({ message: 'An account with that email already exists.' });
  if (error.name === 'ValidationError') return res.status(400).json({ message: 'Please check the submitted details and try again.' });
  console.error('Authentication request failed:', error.message);
  return res.status(500).json({ message: 'Unable to complete the request right now.' });
}

function validPassword(password) {
  return typeof password === 'string' && password.length >= 8 && Buffer.byteLength(password, 'utf8') <= 72;
}

async function registerUser(req, res) {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!name || name.length > 80) return res.status(400).json({ message: 'Name is required and must be 80 characters or fewer.' });
  if (!EMAIL_PATTERN.test(email) || email.length > 254) return res.status(400).json({ message: 'Enter a valid email address.' });
  if (!validPassword(password)) return res.status(400).json({ message: 'Password must be at least 8 characters and no more than 72 bytes.' });

  try {
    const existingUser = await User.findOne({ email }).select('_id');
    if (existingUser) return res.status(409).json({ message: 'An account with that email already exists.' });
    const user = await User.create({ name, email, password: await bcrypt.hash(password, 10) });
    return res.status(201).json({
      message: 'Account created successfully.',
      token: createToken(user._id, user.authVersion),
      user: { id: user._id, name: user.name, email: user.email }
    });
  } catch (error) {
    return handleAuthError(res, error);
  }
}

async function loginUser(req, res) {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!EMAIL_PATTERN.test(email) || !password) return res.status(400).json({ message: 'Enter a valid email address and password.' });

  try {
    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await bcrypt.compare(password, user.password))) return res.status(401).json({ message: 'Invalid email or password.' });
    return res.json({
      message: 'Login successful.',
      token: createToken(user._id, user.authVersion),
      user: { id: user._id, name: user.name, email: user.email }
    });
  } catch (error) {
    return handleAuthError(res, error);
  }
}

function resetEmailConfigured() {
  return ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'EMAIL_FROM', 'APP_URL'].every((key) => Boolean(process.env[key]));
}

async function requestPasswordReset(req, res) {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!EMAIL_PATTERN.test(email) || email.length > 254) return res.status(400).json({ message: 'Enter a valid email address.' });
  if (!resetEmailConfigured()) return res.status(503).json({ message: 'Password reset email is not configured on the server yet.' });

  try {
    const user = await User.findOne({ email });
    if (!user) return res.json({ message: RESET_MESSAGE });
    const reset = createResetToken();
    user.passwordResetTokenHash = reset.tokenHash;
    user.passwordResetExpiresAt = reset.expiresAt;
    await user.save();

    const resetUrl = new URL('/reset-password.html', process.env.APP_URL);
    resetUrl.searchParams.set('token', reset.token);
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT),
      secure: process.env.SMTP_SECURE === 'true',
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
    });
    try {
      await transporter.sendMail({
        from: process.env.EMAIL_FROM,
        to: user.email,
        subject: 'Reset your Pennywise password',
        text: `Use this link within 30 minutes to reset your Pennywise password: ${resetUrl.href}`,
        html: `<p>Use this link within 30 minutes to reset your Pennywise password:</p><p><a href="${resetUrl.href}">Reset password</a></p><p>If you did not request this, ignore this message.</p>`
      });
    } catch (mailError) {
      user.passwordResetTokenHash = null;
      user.passwordResetExpiresAt = null;
      await user.save();
      console.error('Password reset email failed:', mailError.message);
    }
    return res.json({ message: RESET_MESSAGE });
  } catch (error) {
    return handleAuthError(res, error);
  }
}

async function resetPassword(req, res) {
  const token = typeof req.body?.token === 'string' ? req.body.token : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!/^[a-f0-9]{64}$/i.test(token)) return res.status(400).json({ message: 'That reset link is invalid or expired.' });
  if (!validPassword(password)) return res.status(400).json({ message: 'Password must be at least 8 characters and no more than 72 bytes.' });

  try {
    const tokenHash = hashResetToken(token);
    const tokenQuery = { passwordResetTokenHash: tokenHash, passwordResetExpiresAt: { $gt: new Date() } };
    const candidate = await User.findOne(tokenQuery).select('_id');
    if (!candidate) return res.status(400).json({ message: 'That reset link is invalid or expired.' });
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.findOneAndUpdate(
      tokenQuery,
      { $set: { password: passwordHash, passwordResetTokenHash: null, passwordResetExpiresAt: null }, $inc: { authVersion: 1 } },
      { new: true, runValidators: true }
    );
    if (!user) return res.status(400).json({ message: 'That reset link is invalid or expired.' });
    return res.json({ message: 'Password changed. Sign in with your new password.' });
  } catch (error) {
    return handleAuthError(res, error);
  }
}

async function deleteAccount(req, res) {
  const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  if (!currentPassword) return res.status(400).json({ message: 'Enter your current password to delete the account.' });
  let session;
  try {
    const user = await User.findById(req.user._id).select('+password');
    if (!user) return res.status(404).json({ message: 'Account not found.' });
    if (!(await bcrypt.compare(currentPassword, user.password))) return res.status(401).json({ message: 'Current password is incorrect.' });
    session = await mongoose.startSession();
    await session.withTransaction(async () => {
      await Expense.deleteMany({ user: user._id }, { session });
      await Budget.deleteMany({ user: user._id }, { session });
      await RecurringRule.deleteMany({ user: user._id }, { session });
      await User.deleteOne({ _id: user._id }, { session });
    });
    return res.json({ message: 'Account and associated financial data deleted.' });
  } catch (error) {
    console.error('Account deletion failed:', error.message);
    return res.status(500).json({ message: 'Could not delete the account. Please try again later.' });
  } finally {
    if (session) await session.endSession();
  }
}

function getCurrentUser(req, res) {
  return res.json({ user: { id: req.user._id, name: req.user.name, email: req.user.email } });
}

module.exports = { registerUser, loginUser, requestPasswordReset, resetPassword, deleteAccount, getCurrentUser };
