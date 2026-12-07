import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { getEnv } from '../../config/env.js';
import { User } from '../../models/User.js';
import { RefreshToken } from '../../models/RefreshToken.js';
import { Category } from '../../models/Category.js';
import { DEFAULT_CATEGORIES } from '../../constants/defaults.js';
import { AppError } from '../../utils/http.js';

function hashRefreshToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function signAccessToken(user) {
  const env = getEnv();
  return jwt.sign(
    { sub: user._id.toString(), role: user.role, type: 'access' },
    env.jwtAccessSecret,
    { expiresIn: env.jwtAccessExpiresIn }
  );
}

async function issueSessionTokens(user, meta = {}, existingFamilyId = null) {
  const env = getEnv();
  const rawRefresh = crypto.randomBytes(48).toString('hex');
  const tokenHash = hashRefreshToken(rawRefresh);
  const familyId = existingFamilyId || crypto.randomUUID();
  const expiresAt = new Date(Date.now() + env.jwtRefreshDays * 24 * 60 * 60 * 1000);

  await RefreshToken.create({
    userId: user._id,
    tokenHash,
    familyId,
    expiresAt,
    userAgent: meta.userAgent?.slice(0, 256),
    ipAddress: meta.ipAddress?.slice(0, 64),
  });

  return {
    accessToken: signAccessToken(user),
    refreshToken: rawRefresh,
    tokenHash,
    expiresAt,
  };
}

export async function registerUser(input, meta = {}) {
  const existing = await User.findOne({ email: input.email }).lean();
  if (existing) {
    throw new AppError(409, 'EMAIL_IN_USE', 'An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(input.password, getEnv().bcryptRounds);

  const user = await User.create({
    name: input.name,
    email: input.email,
    passwordHash,
    currency: input.currency,
    timezone: input.timezone,
    lastLoginAt: new Date(),
  });

  // Seed default categories for the new user
  const categoryDocs = DEFAULT_CATEGORIES.map((cat) => ({
    userId: user._id,
    name: cat.name,
    normalizedName: cat.name.toLowerCase(),
    type: cat.type,
    color: cat.color,
    icon: cat.icon,
    isDefault: true,
  }));
  await Category.insertMany(categoryDocs);

  const tokens = await issueSessionTokens(user, meta);
  return { user: user.toJSON(), ...tokens };
}

export async function loginUser(input, meta = {}) {
  const user = await User.findOne({ email: input.email }).select('+passwordHash');
  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  if (!user.isActive) {
    throw new AppError(403, 'ACCOUNT_DISABLED', 'This account has been deactivated');
  }

  const passwordMatches = await bcrypt.compare(input.password, user.passwordHash);
  if (!passwordMatches) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const tokens = await issueSessionTokens(user, meta);
  return { user: user.toJSON(), ...tokens };
}

export async function refreshSession(rawRefreshToken, meta = {}) {
  if (!rawRefreshToken) {
    throw new AppError(401, 'REFRESH_TOKEN_MISSING', 'Refresh token cookie is required');
  }

  const tokenHash = hashRefreshToken(rawRefreshToken);
  const stored = await RefreshToken.findOne({ tokenHash });

  if (!stored) {
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Refresh session is invalid');
  }

  if (stored.revokedAt) {
    // Reuse detected — revoke all tokens in this family
    await RefreshToken.updateMany(
      { familyId: stored.familyId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    throw new AppError(401, 'TOKEN_REUSE_DETECTED', 'Session compromised; please sign in again');
  }

  if (stored.expiresAt <= new Date()) {
    stored.revokedAt = new Date();
    await stored.save();
    throw new AppError(401, 'REFRESH_TOKEN_EXPIRED', 'Refresh session expired');
  }

  const user = await User.findById(stored.userId);
  if (!user || !user.isActive) {
    throw new AppError(401, 'UNAUTHORIZED', 'Account unavailable');
  }

  const nextTokens = await issueSessionTokens(user, meta, stored.familyId);
  stored.revokedAt = new Date();
  stored.replacedByTokenHash = nextTokens.tokenHash;
  await stored.save();

  return { user: user.toJSON(), ...nextTokens };
}

export async function logoutSession(rawRefreshToken) {
  if (!rawRefreshToken) return;
  const tokenHash = hashRefreshToken(rawRefreshToken);
  const stored = await RefreshToken.findOne({ tokenHash });
  if (stored) {
    await RefreshToken.updateMany(
      { familyId: stored.familyId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
  }
}

export async function logoutAllSessions(userId) {
  await RefreshToken.updateMany(
    { userId, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}

export async function getCurrentUser(userId) {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
  }
  return user.toJSON();
}
