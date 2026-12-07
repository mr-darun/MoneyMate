import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { startTestDb, clearTestDb, stopTestDb } from './helpers/testDb.js';
import { createApp } from '../src/app.js';
import { redactObject } from '../src/config/logger.js';

let app;

beforeAll(async () => {
  await startTestDb();
  app = createApp();
});

beforeEach(async () => {
  await clearTestDb();
});

afterAll(async () => {
  await stopTestDb();
});

describe('Security, Injection & Error-Handling QA', () => {
  it('returns 400 INVALID_JSON on malformed JSON payload without 500 stack leak', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": "bad"');
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });

  it('blocks NoSQL operator keys ($gt, $ne, dotted keys) in body and query', async () => {
    const bodyInjection = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: { $gt: '' }, password: 'x' });
    expect(bodyInjection.status).toBe(400);
    expect(bodyInjection.body.error.code).toBe('INVALID_INPUT');

    const queryInjection = await request(app).get('/api/v1/transactions?search[$ne]=foo');
    expect(queryInjection.status).toBe(400);
    expect(queryInjection.body.error.code).toBe('INVALID_INPUT');
  });

  it('rejects expired and tampered JWT tokens with 401', async () => {
    const expired = jwt.sign(
      { sub: '507f1f77bcf86cd799439011', type: 'access' },
      process.env.JWT_ACCESS_SECRET,
      { expiresIn: -10 }
    );
    const expRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${expired}`);
    expect(expRes.status).toBe(401);
    expect(expRes.body.error.code).toBe('TOKEN_EXPIRED');

    const tampered = jwt.sign(
      { sub: '507f1f77bcf86cd799439011', type: 'access' },
      'wrong_secret_key_for_tamper_test'
    );
    const tampRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${tampered}`);
    expect(tampRes.status).toBe(401);
    expect(tampRes.body.error.code).toBe('INVALID_TOKEN');
  });

  it('redacts passwords, tokens, and API keys from structured logs', () => {
    const sanitized = redactObject({
      email: 'user@example.com',
      password: 'Password1!',
      nested: {
        apiKey: 'sk-123456',
        authorization: 'Bearer abc',
        safeField: 'visible',
      },
    });
    expect(sanitized.password).toBe('[REDACTED]');
    expect(sanitized.nested.apiKey).toBe('[REDACTED]');
    expect(sanitized.nested.authorization).toBe('[REDACTED]');
    expect(sanitized.nested.safeField).toBe('visible');
  });

  it('enforces CORS allowlist and omits ACAO header for disallowed origins', async () => {
    const allowed = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'http://localhost:5173');
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');

    const blocked = await request(app)
      .get('/api/v1/health')
      .set('Origin', 'https://evil-site.example.com');
    expect(blocked.headers['access-control-allow-origin']).toBeUndefined();
  });
});
