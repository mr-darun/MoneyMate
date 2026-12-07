import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { startTestDb, clearTestDb, stopTestDb } from './helpers/testDb.js';
import { createApp } from '../src/app.js';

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

describe('Complete MoneyMate User Financial Journey', () => {
  it('completes end-to-end journey from signup through ledger, budgets, goals, analytics, and notifications', async () => {
    // 1. Register user
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Jordan Lee',
      email: 'jordan@example.com',
      password: 'Password1!',
      currency: 'USD',
    });
    expect(reg.status).toBe(201);
    const token = reg.body.data.accessToken;

    // 2. Fetch seeded categories
    const catsRes = await request(app)
      .get('/api/v1/categories')
      .set('Authorization', `Bearer ${token}`);
    const salaryCat = catsRes.body.data.find((c) => c.name === 'Salary');
    const groceriesCat = catsRes.body.data.find((c) => c.name === 'Groceries');

    const periodKey = new Date().toISOString().slice(0, 7);
    const today = new Date().toISOString().slice(0, 10);

    // 3. Create monthly budget ($200)
    const budgetRes = await request(app)
      .post('/api/v1/budgets')
      .set('Authorization', `Bearer ${token}`)
      .send({ categoryId: groceriesCat._id, periodKey, limitMinor: 20000 });
    expect(budgetRes.status).toBe(201);

    // 4. Record income ($3,000), expense ($160 = 80% of budget), refund ($20 -> net $140 = 70%), transfer ($500)
    await request(app)
      .post('/api/v1/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'income', amountMinor: 300000, categoryId: salaryCat._id, title: 'Salary', occurredAt: today });

    await request(app)
      .post('/api/v1/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'expense', amountMinor: 16000, categoryId: groceriesCat._id, title: 'Grocery Run', occurredAt: today });

    await request(app)
      .post('/api/v1/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'refund', amountMinor: 2000, categoryId: groceriesCat._id, title: 'Damaged Item Refund', occurredAt: today });

    await request(app)
      .post('/api/v1/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'transfer', amountMinor: 50000, title: 'Account Transfer', occurredAt: today });

    // 5. Verify budget recalculated after refund ($140 / $200 = 70%)
    const budgetsAfter = await request(app)
      .get(`/api/v1/budgets?periodKey=${periodKey}`)
      .set('Authorization', `Bearer ${token}`);
    expect(budgetsAfter.body.data[0].spentMinor).toBe(14000);
    expect(budgetsAfter.body.data[0].remainingMinor).toBe(6000);
    expect(budgetsAfter.body.data[0].utilizationPct).toBe(70);

    // 6. Create Savings Goal + Contribute with linked transfer + Withdraw partially
    const goalRes = await request(app)
      .post('/api/v1/goals')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Vacation Fund', targetAmountMinor: 100000 });
    const goalId = goalRes.body.data._id;

    await request(app)
      .post(`/api/v1/goals/${goalId}/contributions`)
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'contribution', amountMinor: 50000, createTransaction: true });

    await request(app)
      .post(`/api/v1/goals/${goalId}/contributions`)
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'withdrawal', amountMinor: 10000, createTransaction: false });

    const goalCheck = await request(app)
      .get(`/api/v1/goals/${goalId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(goalCheck.body.data.currentAmountMinor).toBe(40000);
    expect(goalCheck.body.data.progressPct).toBe(40);

    // 7. Verify Analytics overview reflects true cashflow (transfers & goal allocations NOT counted as expenses)
    const overviewRes = await request(app)
      .get(`/api/v1/analytics/overview?periodKey=${periodKey}`)
      .set('Authorization', `Bearer ${token}`);
    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.data.incomeMinor).toBe(300000);
    expect(overviewRes.body.data.expenseMinor).toBe(14000);
    expect(overviewRes.body.data.netMinor).toBe(286000);

    // 8. Notifications populated (50%, 75% budget alerts + 25%, 50% goal milestones)
    const notifRes = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${token}`);
    expect(notifRes.status).toBe(200);
    expect(notifRes.body.data.length).toBeGreaterThanOrEqual(4);
  });
});
