import crypto from 'crypto';
import User from '../models/User.js';
import { signAuthToken } from '../utils/jwt.js';
import { getOrCreateSettings } from './settingsService.js';
import { recordAudit } from '../helpers/historyHelper.js';
import { syncWeeklyReportsOnLogin } from './performanceService.js';

function sanitizeUser(userDoc) {
  const u = typeof userDoc.toObject === 'function' ? userDoc.toObject() : { ...userDoc };
  delete u.passwordHash;
  delete u.resetTokenHash;
  delete u.resetTokenExpiresAt;
  return u;
}

export async function loginUser({ email, password, rememberMe = false, ipAddress = '' }) {
  const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+passwordHash');
  if (!user || user.status !== 'active') {
    const err = new Error('Invalid email or password.');
    err.statusCode = 401;
    throw err;
  }

  const valid = await user.comparePassword(password);
  if (!valid) {
    const err = new Error('Invalid email or password.');
    err.statusCode = 401;
    throw err;
  }

  user.lastLoginAt = new Date();
  await user.save();

  const settings = await getOrCreateSettings(user._id);
  const token = signAuthToken({ sub: String(user._id), email: user.email }, Boolean(rememberMe));

  await recordAudit({
    owner: user._id,
    entityType: 'User',
    entityId: String(user._id),
    action: 'LOGIN',
    ipAddress,
  });

  // Auto-generate & store Monday/completed Tue-Sun weekly report on login
  await syncWeeklyReportsOnLogin(user._id).catch(() => {});

  return { user: sanitizeUser(user), settings, token };
}

export async function registerUser({ name, email, password, roleTitle, ipAddress = '' }) {
  const existing = await User.findOne({ email: email.toLowerCase().trim() });
  if (existing) {
    const err = new Error('An account with this email already exists.');
    err.statusCode = 409;
    throw err;
  }

  const passwordHash = await User.hashPassword(password);
  const user = await User.create({
    name: name.trim(),
    email: email.toLowerCase().trim(),
    passwordHash,
    roleTitle: roleTitle || 'Real Estate Consultant',
    lastLoginAt: new Date(),
  });

  const settings = await getOrCreateSettings(user._id);
  const token = signAuthToken({ sub: String(user._id), email: user.email }, false);

  await recordAudit({
    owner: user._id,
    entityType: 'User',
    entityId: String(user._id),
    action: 'REGISTER',
    ipAddress,
  });

  // Auto-generate & store Monday/completed Tue-Sun weekly report on login
  await syncWeeklyReportsOnLogin(user._id).catch(() => {});

  return { user: sanitizeUser(user), settings, token };
}

export async function getSessionProfile(userId) {
  const user = await User.findById(userId).lean();
  if (!user) {
    const err = new Error('User not found.');
    err.statusCode = 404;
    throw err;
  }
  const settings = await getOrCreateSettings(userId);
  // Ensure completed Tue-Sun weekly report is generated & stored when session restores
  syncWeeklyReportsOnLogin(userId).catch(() => {});
  return { user: sanitizeUser(user), settings };
}

export async function requestPasswordReset(email) {
  const user = await User.findOne({ email: email.toLowerCase().trim() });
  if (!user) {
    return { requested: true, message: 'If an account matches that email, reset instructions have been generated.' };
  }
  const rawToken = crypto.randomBytes(24).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  user.resetTokenHash = tokenHash;
  user.resetTokenExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
  await user.save();

  return {
    requested: true,
    message: 'Password reset token generated (valid for 30 minutes).',
    devResetHint: process.env.NODE_ENV === 'development' ? rawToken : undefined,
  };
}

export async function resetPasswordWithToken({ email, token, newPassword }) {
  const tokenHash = crypto.createHash('sha256').update(String(token)).digest('hex');
  const user = await User.findOne({
    email: email.toLowerCase().trim(),
    resetTokenHash: tokenHash,
    resetTokenExpiresAt: { $gt: new Date() },
  }).select('+passwordHash +resetTokenHash +resetTokenExpiresAt');

  if (!user) {
    const err = new Error('Reset token is invalid or expired.');
    err.statusCode = 400;
    throw err;
  }

  user.passwordHash = await User.hashPassword(newPassword);
  user.resetTokenHash = null;
  user.resetTokenExpiresAt = null;
  await user.save();

  return { reset: true };
}

export async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) {
    const err = new Error('User not found.');
    err.statusCode = 404;
    throw err;
  }
  const ok = await user.comparePassword(currentPassword);
  if (!ok) {
    const err = new Error('Current password is incorrect.');
    err.statusCode = 400;
    throw err;
  }
  user.passwordHash = await User.hashPassword(newPassword);
  await user.save();
  return { updated: true };
}
