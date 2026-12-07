import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { startTestDb, clearTestDb, stopTestDb } from './helpers/testDb.js';
import { createApp } from '../src/app.js';
import { Category } from '../src/models/Category.js';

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

const SAMPLE_USER = {
  name: 'Alex Morgan',
  email: 'alex@example.com',
  password: 'Password1!',
  currency: 'USD',
};

describe('Modules 1, 2 & 11: Auth, Users & Settings', () => {
  it('GET /api/v1/health returns connected status', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.database).toBe('connected');
  });

  it('registers user, seeds default categories, strips passwordHash, and rejects duplicates', async () => {
    const res = await request(app).post('/api/v1/auth/register').send(SAMPLE_USER);
    expect(res.status).toBe(201);
    expect(res.body.data.accessToken).toBeTruthy();
    expect(res.body.data.user.email).toBe('alex@example.com');
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.headers['set-cookie']).toBeDefined();

    const cats = await Category.find({ userId: res.body.data.user._id });
    expect(cats.length).toBeGreaterThanOrEqual(10);

    const dup = await request(app).post('/api/v1/auth/register').send(SAMPLE_USER);
    expect(dup.status).toBe(409);
  });

  it('rejects weak passwords and unknown fields', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ ...SAMPLE_USER, password: 'weak', role: 'admin' });
    expect(res.status).toBe(422);
  });

  it('logs in, rotates refresh token, and revokes family on refresh token reuse', async () => {
    await request(app).post('/api/v1/auth/register').send(SAMPLE_USER);

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: SAMPLE_USER.email, password: SAMPLE_USER.password });
    expect(loginRes.status).toBe(200);

    const initialCookie = loginRes.headers['set-cookie'][0];

    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', initialCookie);
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();
    const rotatedCookie = refreshRes.headers['set-cookie'][0];

    // Replay old refresh token -> reuse detected!
    const reuseRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', initialCookie);
    expect(reuseRes.status).toBe(401);
    expect(reuseRes.body.error.code).toBe('TOKEN_REUSE_DETECTED');

    // Rotated token from same family should now also be revoked
    const afterReuseRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', rotatedCookie);
    expect(afterReuseRes.status).toBe(401);
  });

  it('protects /auth/me and supports user profile, password change, and settings', async () => {
    const unauth = await request(app).get('/api/v1/auth/me');
    expect(unauth.status).toBe(401);

    const reg = await request(app).post('/api/v1/auth/register').send(SAMPLE_USER);
    const token = reg.body.data.accessToken;
    const cookie = reg.headers['set-cookie'][0];

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.email).toBe('alex@example.com');

    // Settings update
    const settingsRes = await request(app)
      .patch('/api/v1/settings')
      .set('Authorization', `Bearer ${token}`)
      .send({
        currency: 'EUR',
        monthStartDay: 5,
        notificationPreferences: { budgetAlerts: false },
      });
    expect(settingsRes.status).toBe(200);
    expect(settingsRes.body.data.currency).toBe('EUR');
    expect(settingsRes.body.data.monthStartDay).toBe(5);
    expect(settingsRes.body.data.notificationPreferences.budgetAlerts).toBe(false);

    // Password change revokes existing refresh session
    const pwRes = await request(app)
      .patch('/api/v1/users/me/password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'Password1!', newPassword: 'NewPassword2@' });
    expect(pwRes.status).toBe(200);

    const oldRefresh = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookie);
    expect(oldRefresh.status).toBe(401);
  });
});
