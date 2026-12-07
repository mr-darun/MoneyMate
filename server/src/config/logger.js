const SENSITIVE_KEYS = new Set([
  'password',
  'passwordhash',
  'currentpassword',
  'newpassword',
  'token',
  'accesstoken',
  'refreshtoken',
  'authorization',
  'cookie',
  'secret',
  'apikey',
]);

export function redactObject(value) {
  if (value === null || value === undefined || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(redactObject);
  }
  const out = {};
  for (const [k, v] of Object.entries(value)) {
    if (SENSITIVE_KEYS.has(k.toLowerCase())) {
      out[k] = '[REDACTED]';
    } else {
      out[k] = redactObject(v);
    }
  }
  return out;
}

export const logger = {
  info(message, meta = {}) {
    if (process.env.NODE_ENV === 'test') return;
    console.log(JSON.stringify({ level: 'info', ts: new Date().toISOString(), message, ...redactObject(meta) }));
  },
  warn(message, meta = {}) {
    if (process.env.NODE_ENV === 'test') return;
    console.warn(JSON.stringify({ level: 'warn', ts: new Date().toISOString(), message, ...redactObject(meta) }));
  },
  error(message, meta = {}) {
    if (process.env.NODE_ENV === 'test') return;
    console.error(JSON.stringify({ level: 'error', ts: new Date().toISOString(), message, ...redactObject(meta) }));
  },
};
