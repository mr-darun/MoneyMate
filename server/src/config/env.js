import dotenv from 'dotenv';

dotenv.config();

function requireSecret(name) {
  const val = process.env[name];
  if (!val || val.trim().length < 16) {
    throw new Error(`Missing or weak required secret environment variable: ${name}`);
  }
  return val.trim();
}

export function loadEnv() {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const isTest = nodeEnv === 'test';

  return {
    nodeEnv,
    isProd: nodeEnv === 'production',
    isTest,
    port: Number(process.env.PORT || 5000),
    mongoUri: isTest
      ? process.env.MONGO_URI || ''
      : process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/moneymate',
    corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
    cookieSameSite: (process.env.COOKIE_SAME_SITE || (nodeEnv === 'production' ? 'none' : 'lax')).toLowerCase(),
    jwtAccessSecret: requireSecret('JWT_ACCESS_SECRET'),
    jwtRefreshSecret: requireSecret('JWT_REFRESH_SECRET'),
    jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    jwtRefreshDays: Number(process.env.JWT_REFRESH_DAYS || 7),
    bcryptRounds: Number(process.env.BCRYPT_ROUNDS || (isTest ? 4 : 12)),
    aiProvider: (process.env.AI_PROVIDER || 'openai_compatible').trim().toLowerCase(),
    aiModel: (process.env.AI_MODEL || 'gpt-4o-mini').trim(),
    aiApiKey: (process.env.AI_API_KEY || '').trim(),
    aiBaseUrl: (process.env.AI_BASE_URL || '').trim(),
    aiMaxTokens: Math.min(1500, Math.max(100, Number(process.env.AI_MAX_TOKENS || 700))),
    aiTimeoutMs: Math.min(30000, Math.max(3000, Number(process.env.AI_TIMEOUT_MS || 20000))),
  };
}

let cachedEnv = null;
export function getEnv() {
  if (!cachedEnv) {
    cachedEnv = loadEnv();
  }
  return cachedEnv;
}
