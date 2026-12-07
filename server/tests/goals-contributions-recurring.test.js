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

async function registerUser() {
  const res = await request(app).post('/api/v1/auth/register').send({
    name: 'Goal User',
    email: 'goal@example.com',
    password: 'Password1!',
    currency: 'USD',
  });
  const catsRes = await request(app)
    .get('/api/v1/categories')
    .set('Authorization', `Bearer ${res.body.data.accessToken}`);
  return { token: res.body.data.accessToken, categories: catsRes.body.data };
}

describe('Modules 6, 7 & 10: Savings Goals, Contributions, Withdrawals & Recurring', () => {
  it('records contributions as transfers (no expense double-count), supports withdrawals & history', async () => {
    const { token } = await registerUser();

    const goalRes = await request(app)
      .post('/api/v1/goals')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Emergency Fund',
        targetAmountMinor: 100000,
        targetDate: '2027-12-01',
        priority: 'high',
      });
    expect(goalRes.status).toBe(201);
    const goalId = goalRes.body.data._id;

    // Contribute 100% with linked ledger transaction -> must record as 'transfer', NOT 'expense'
    const contribRes = await request(app)
      .post(`/api/v1/goals/${goalId}/contributions`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        type: 'contribution',
        amountMinor: 100000,
        notes: 'Initial lump sum',
        createTransaction: true,
      });
    expect(contribRes.status).toBe(201);
    expect(contribRes.body.data.goal.status).toBe('completed');
    expect(contribRes.body.data.goal.progressPct).toBe(100);

    // Verify expenseMinor is still 0 (not double-counted as expense!)
    const summaryRes = await request(app)
      .get('/api/v1/transactions/summary')
      .set('Authorization', `Bearer ${token}`);
    expect(summaryRes.body.data.expenseMinor).toBe(0);
    expect(summaryRes.body.data.transferMinor).toBe(100000);

    const notifications = await Notification.find({ type: { $in: ['goal_milestone', 'goal_completed'] } });
    expect(notifications.length).toBe(4);

    // Over-withdrawal rejected
    const overWithdraw = await request(app)
      .post(`/api/v1/goals/${goalId}/contributions`)
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'withdrawal', amountMinor: 200000 });
    expect(overWithdraw.status).toBe(422);

    // Valid withdrawal of $250 -> reverts goal status to active and lowers progress to 75%
    const withdrawRes = await request(app)
      .post(`/api/v1/goals/${goalId}/contributions`)
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'withdrawal', amountMinor: 25000, notes: 'Car repair' });
    expect(withdrawRes.status).toBe(201);
    expect(withdrawRes.body.data.goal.currentAmountMinor).toBe(75000);
    expect(withdrawRes.body.data.goal.status).toBe('active');
    expect(withdrawRes.body.data.goal.progressPct).toBe(75);

    // Contribution history lists both entries
    const historyRes = await request(app)
      .get(`/api/v1/goals/${goalId}/contributions`)
      .set('Authorization', `Bearer ${token}`);
    expect(historyRes.status).toBe(200);
    expect(historyRes.body.data.length).toBe(2);
  });

  it('creates recurring rule and processes due occurrences into transactions', async () => {
    const { token, categories } = await registerUser();
    const salaryCat = categories.find((c) => c.name === 'Salary');

    const yesterday = new Date(Date.now() - 86400 * 1000).toISOString().slice(0, 10);
    const recRes = await request(app)
      .post('/api/v1/recurring')
      .set('Authorization', `Bearer ${token}`)
      .send({
        categoryId: salaryCat._id,
        type: 'income',
        amountMinor: 300000,
        title: 'Monthly Payroll',
        frequency: 'monthly',
        startDate: yesterday,
      });
    expect(recRes.status).toBe(201);

    const procRes = await request(app)
      .post('/api/v1/recurring/process-due')
      .set('Authorization', `Bearer ${token}`);
    expect(procRes.status).toBe(200);
    expect(procRes.body.data.processedCount).toBe(1);
    expect(procRes.body.data.transactions[0].title).toBe('Monthly Payroll');

    const secondProc = await request(app)
      .post('/api/v1/recurring/process-due')
      .set('Authorization', `Bearer ${token}`);
    expect(secondProc.body.data.processedCount).toBe(0);
  });
});
