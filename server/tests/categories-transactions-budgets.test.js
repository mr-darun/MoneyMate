import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { startTestDb, clearTestDb, stopTestDb } from './helpers/testDb.js';
import { createApp } from '../src/app.js';
import { Notification } from '../src/models/Notification.js';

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

async function registerAndToken(email = 'user1@example.com') {
  const res = await request(app).post('/api/v1/auth/register').send({
    name: 'Test User',
    email,
    password: 'Password1!',
    currency: 'USD',
  });
  const catsRes = await request(app)
    .get('/api/v1/categories')
    .set('Authorization', `Bearer ${res.body.data.accessToken}`);
  return {
    token: res.body.data.accessToken,
    categories: catsRes.body.data,
  };
}

describe('Modules 3, 4 & 5: Categories, Transactions, Transfers, Refunds & Budgets', () => {
  it('creates custom category, blocks duplicate, and prevents deleting category in use', async () => {
    const { token } = await registerAndToken();

    const createRes = await request(app)
      .post('/api/v1/categories')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Pet Care', type: 'expense', color: '#10B981' });
    expect(createRes.status).toBe(201);
    const catId = createRes.body.data._id;

    const dupRes = await request(app)
      .post('/api/v1/categories')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'pet care', type: 'expense' });
    expect(dupRes.status).toBe(409);

    await request(app)
      .post('/api/v1/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'expense',
        amountMinor: 4500,
        categoryId: catId,
        title: 'Vet Visit',
        occurredAt: '2026-12-05T10:00:00Z',
      });

    const delRes = await request(app)
      .delete(`/api/v1/categories/${catId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(delRes.status).toBe(409);
  });

  it('handles refunds and transfers without inflating income or expenses, exports safe CSV, and isolates users', async () => {
    const userA = await registerAndToken('a@example.com');
    const userB = await registerAndToken('b@example.com');

    const expenseCat = userA.categories.find((c) => c.type === 'expense');
    const incomeCat = userA.categories.find((c) => c.type === 'income');

    // Type mismatch rejected
    const mismatch = await request(app)
      .post('/api/v1/transactions')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        type: 'expense',
        amountMinor: 1000,
        categoryId: incomeCat._id,
        title: 'Bad Type',
        occurredAt: '2026-12-01',
      });
    expect(mismatch.status).toBe(422);

    // Income: $5,000
    await request(app)
      .post('/api/v1/transactions')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        type: 'income',
        amountMinor: 500000,
        categoryId: incomeCat._id,
        title: 'December Salary',
        occurredAt: '2026-12-01',
      });

    // Expense: $125.50
    const expRes = await request(app)
      .post('/api/v1/transactions')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        type: 'expense',
        amountMinor: 12550,
        categoryId: expenseCat._id,
        title: '=SUM(A1:A2)',
        occurredAt: '2026-12-03',
      });
    expect(expRes.status).toBe(201);
    const txId = expRes.body.data._id;

    // Refund on expense category: $25.50 -> reduces net expense to $100.00, does NOT inflate income
    const refRes = await request(app)
      .post('/api/v1/transactions')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        type: 'refund',
        amountMinor: 2550,
        categoryId: expenseCat._id,
        title: 'Merchant Refund',
        occurredAt: '2026-12-04',
      });
    expect(refRes.status).toBe(201);

    // Transfer: $2,000 -> must NOT inflate income or expenses
    const trfRes = await request(app)
      .post('/api/v1/transactions')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        type: 'transfer',
        amountMinor: 200000,
        title: 'Savings Sweep',
        occurredAt: '2026-12-05',
      });
    expect(trfRes.status).toBe(201);

    // Cross-user isolation
    const crossRead = await request(app)
      .get(`/api/v1/transactions/${txId}`)
      .set('Authorization', `Bearer ${userB.token}`);
    expect(crossRead.status).toBe(404);

    // Summary math
    const summaryRes = await request(app)
      .get('/api/v1/transactions/summary')
      .set('Authorization', `Bearer ${userA.token}`);
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.data.incomeMinor).toBe(500000);
    expect(summaryRes.body.data.expenseMinor).toBe(10000);
    expect(summaryRes.body.data.transferMinor).toBe(200000);
    expect(summaryRes.body.data.netMinor).toBe(490000);

    // CSV formula sanitization
    const csvRes = await request(app)
      .get('/api/v1/transactions/export')
      .set('Authorization', `Bearer ${userA.token}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.text).toContain("'=SUM(A1:A2)");
  });

  it('evaluates 50/75/90/100/above-100 budget thresholds without duplicates and recalculates on edits', async () => {
    const { token, categories } = await registerAndToken('budget@example.com');
    const groceries = categories.find((c) => c.name === 'Groceries');

    const bRes = await request(app)
      .post('/api/v1/budgets')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categoryId: groceries._id,
        periodKey: '2026-12',
        limitMinor: 10000,
      });
    expect(bRes.status).toBe(201);

    // Spend 80% -> triggers 50 and 75 thresholds
    const tx1 = await request(app)
      .post('/api/v1/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'expense',
        amountMinor: 8000,
        categoryId: groceries._id,
        title: 'Market 1',
        occurredAt: '2026-12-05',
      });

    let alerts = await Notification.find({});
    expect(alerts.length).toBe(2); // 50% and 75%

    // Edit to 85% -> must NOT duplicate 50% or 75% notifications
    await request(app)
      .patch(`/api/v1/transactions/${tx1.body.data._id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ amountMinor: 8500 });

    alerts = await Notification.find({});
    expect(alerts.length).toBe(2);

    // Spend another 30% (total 115%) -> triggers 90, 100, and above-100
    await request(app)
      .post('/api/v1/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'expense',
        amountMinor: 3000,
        categoryId: groceries._id,
        title: 'Market 2',
        occurredAt: '2026-12-06',
      });

    alerts = await Notification.find({});
    expect(alerts.length).toBe(5); // 50, 75, 90, 100, above_100

    const listRes = await request(app)
      .get('/api/v1/budgets?periodKey=2026-12')
      .set('Authorization', `Bearer ${token}`);
    expect(listRes.body.data[0].spentMinor).toBe(11500);
    expect(listRes.body.data[0].status).toBe('above_100');

    // Copy to 2027-01
    const copyRes = await request(app)
      .post('/api/v1/budgets/copy-previous')
      .set('Authorization', `Bearer ${token}`)
      .send({ fromPeriodKey: '2026-12', toPeriodKey: '2027-01' });
    expect(copyRes.status).toBe(200);
    expect(copyRes.body.data.copiedCount).toBe(1);
  });
});
