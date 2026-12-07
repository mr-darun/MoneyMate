import jwt from 'jsonwebtoken';
import { getEnv } from '../config/env.js';
import { User } from '../models/User.js';
import { AppError, asyncHandler } from '../utils/http.js';

export const requireAuth = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication token is required');
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw new AppError(401, 'UNAUTHORIZED', 'Authentication token is required');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, getEnv().jwtAccessSecret);
  } catch (err) {
    const code = err?.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'INVALID_TOKEN';
    throw new AppError(401, code, 'Invalid or expired access token');
  }

  if (decoded?.type !== 'access' || !decoded?.sub) {
    throw new AppError(401, 'INVALID_TOKEN', 'Malformed token claims');
  }

  const user = await User.findById(decoded.sub).lean();
  if (!user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Account no longer exists');
  }
  if (!user.isActive) {
    throw new AppError(403, 'ACCOUNT_DISABLED', 'This account has been deactivated');
  }

  req.user = {
    id: user._id.toString(),
    role: user.role,
    currency: user.currency,
    timezone: user.timezone,
    monthStartDay: user.monthStartDay,
  };

  next();
});

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError(401, 'UNAUTHORIZED', 'Authentication required'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError(403, 'FORBIDDEN', 'Insufficient permissions for this resource'));
    }
    return next();
  };
}
