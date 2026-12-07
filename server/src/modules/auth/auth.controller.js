import { getEnv } from '../../config/env.js';
import { asyncHandler, sendSuccess } from '../../utils/http.js';
import {
  registerUser,
  loginUser,
  refreshSession,
  logoutSession,
  logoutAllSessions,
  getCurrentUser,
} from './auth.service.js';

export const REFRESH_COOKIE_NAME = 'mm_refresh';

function setRefreshCookie(res, token, expiresAt) {
  const env = getEnv();
  const sameSite = env.cookieSameSite === 'none' && env.isProd ? 'none' : env.cookieSameSite === 'strict' ? 'strict' : 'lax';
  res.cookie(REFRESH_COOKIE_NAME, token, {
    httpOnly: true,
    secure: env.isProd || sameSite === 'none',
    sameSite,
    path: '/api/v1/auth',
    expires: expiresAt,
  });
}

function clearRefreshCookie(res) {
  const env = getEnv();
  const sameSite = env.cookieSameSite === 'none' && env.isProd ? 'none' : env.cookieSameSite === 'strict' ? 'strict' : 'lax';
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.isProd || sameSite === 'none',
    sameSite,
    path: '/api/v1/auth',
  });
}

function extractMeta(req) {
  return {
    userAgent: req.headers['user-agent'],
    ipAddress: req.ip,
  };
}

export const register = asyncHandler(async (req, res) => {
  const result = await registerUser(req.body, extractMeta(req));
  setRefreshCookie(res, result.refreshToken, result.expiresAt);
  return sendSuccess(res, 201, {
    accessToken: result.accessToken,
    user: result.user,
  });
});

export const login = asyncHandler(async (req, res) => {
  const result = await loginUser(req.body, extractMeta(req));
  setRefreshCookie(res, result.refreshToken, result.expiresAt);
  return sendSuccess(res, 200, {
    accessToken: result.accessToken,
    user: result.user,
  });
});

export const refresh = asyncHandler(async (req, res) => {
  const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
  const result = await refreshSession(rawToken, extractMeta(req));
  setRefreshCookie(res, result.refreshToken, result.expiresAt);
  return sendSuccess(res, 200, {
    accessToken: result.accessToken,
    user: result.user,
  });
});

export const logout = asyncHandler(async (req, res) => {
  const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
  await logoutSession(rawToken);
  clearRefreshCookie(res);
  return sendSuccess(res, 200, { loggedOut: true });
});

export const logoutAll = asyncHandler(async (req, res) => {
  await logoutAllSessions(req.user.id);
  clearRefreshCookie(res);
  return sendSuccess(res, 200, { loggedOutAll: true });
});

export const me = asyncHandler(async (req, res) => {
  const user = await getCurrentUser(req.user.id);
  return sendSuccess(res, 200, user);
});
