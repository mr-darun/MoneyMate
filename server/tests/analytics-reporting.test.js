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

async function registerUser(email = 'analyst@example.com', currency = 'EUR') {
  const res = await request(app).post('/api/v1/auth/register').send({
    name: 'Analyst User',
    email,
    password: 'Password1!',
    currency,
  });
  const catsRes = await request(app)
    .get('/api/v1/categories')
    .set('Authorization', `Bearer ${res.body.data.accessToken}`);
  return { token: res.body.data.accessToken, categories: catsRes.body.data };
}

describe('Financial Analytics & Reporting Module', () => {
  it('handles empty datasets cleanly without fake data', async () => {
    const { token } = await registerUser('empty@example.com', 'GBP');

    const res = await request(app)
      .get('/api/v1/analytics/report?rangeType=current_month')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data.meta.currency).toBe('GBP');
    expect(res.body.data.summary.incomeMinor).toBe(0);
    expect(res.body.data.summary.expenseMinor).toBe(0);
    expect(res.body.data.summary.savingsRatePct).toBe(0);
    expect(res.body.data.categoryBreakdown).toEqual([]);
    expect(res.body.data.budgetUtilization).toEqual([]);
    expect(res.body.data.savingsGoals).toEqual([]);
  });

  it('supports current_month, previous_month, custom, and yearly filters and exports CSV and PDF', async () => {
    const { token, categories } = await registerUser('pro@example.com', 'USD');
    const userB = await registerUser('other@example.com', 'USD');

    const salary = categories.find((c) => c.name === 'Salary');
    const groceries = categories.find((c) => c.name === 'Groceries');

    const now = new Date();
    const currentYear = now.getUTCFullYear();
    const curMonthKey = `${currentYear}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
    const prevDate = new Date(Date.UTC(currentYear, now.getUTCMonth() - 1, 15));
    const prevMonthStr = prevDate.toISOString().slice(0, 10);
    const curMonthStr = new Date(Date.UTC(currentYear, now.getUTCMonth(), 10)).toISOString().slice(0, 10);

    // Budget for current month
    await request(app)
      .post('/api/v1/budgets')
      .set('Authorization', `Bearer ${token}`)
      .send({ categoryId: groceries._id, periodKey: curMonthKey, limitMinor: 50000 });

    // Goal
    const goalRes = await request(app)
      .post('/api/v1/goals')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'House Downpayment', targetAmountMinor: 1000000 });
    await request(app)
      .post(`/api/v1/goals/${goalRes.body.data._id}/contributions`)
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'contribution', amountMinor: 250000 });

    // Current month transactions
    await request(app)
      .post('/api/v1/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'income', amountMinor: 400000, categoryId: salary._id, title: 'Cur Salary', occurredAt: curMonthStr });
    await request(app)
      .post('/api/v1/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'expense', amountMinor: 25000, categoryId: groceries._id, title: 'Cur Groceries', occurredAt: curMonthStr });

    // Previous month transactions
    await request(app)
      .post('/api/v1/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'income', amountMinor: 300000, categoryId: salary._id, title: 'Prev Salary', occurredAt: prevMonthStr });
    await request(app)
      .post('/api/v1/transactions')
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'expense', amountMinor: 50000, categoryId: groceries._id, title: 'Prev Groceries', occurredAt: prevMonthStr });

    // 1. Current month report
    const curRes = await request(app)
      .get('/api/v1/analytics/report?rangeType=current_month')
      .set('Authorization', `Bearer ${token}`);
    expect(curRes.status).toBe(200);
    expect(curRes.body.data.summary.incomeMinor).toBe(400000);
    expect(curRes.body.data.summary.expenseMinor).toBe(25000);
    expect(curRes.body.data.budgetUtilization[0].utilizationPct).toBe(50);
    expect(curRes.body.data.savingsGoals[0].progressPct).toBe(25);

    // 2. Previous month report
    const prevRes = await request(app)
      .get('/api/v1/analytics/report?rangeType=previous_month')
      .set('Authorization', `Bearer ${token}`);
    expect(prevRes.status).toBe(200);
    expect(prevRes.body.data.summary.incomeMinor).toBe(300000);
    expect(prevRes.body.data.summary.expenseMinor).toBe(50000);

    // 3. Yearly overview report (12 monthly buckets)
    const yearRes = await request(app)
      .get(`/api/v1/analytics/report?rangeType=yearly&year=${currentYear}`)
      .set('Authorization', `Bearer ${token}`);
    expect(yearRes.status).toBe(200);
    expect(yearRes.body.data.monthlyComparison).toHaveLength(12);
    expect(yearRes.body.data.summary.incomeMinor).toBeGreaterThanOrEqual(400000);

    // 4. Custom date range
    const customRes = await request(app)
      .get(`/api/v1/analytics/report?rangeType=custom&startDate=${curMonthStr}&endDate=${curMonthStr}`)
      .set('Authorization', `Bearer ${token}`);
    expect(customRes.status).toBe(200);
    expect(customRes.body.data.summary.expenseMinor).toBe(25000);

    // 5. Cross-user isolation: userB sees zero
    const otherRes = await request(app)
      .get(`/api/v1/analytics/report?rangeType=yearly&year=${currentYear}`)
      .set('Authorization', `Bearer ${userB.token}`);
    expect(otherRes.body.data.summary.incomeMinor).toBe(0);

    // 6. Export CSV
    const csvRes = await request(app)
      .get(`/api/v1/analytics/export?format=csv&rangeType=yearly&year=${currentYear}`)
      .set('Authorization', `Bearer ${token}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('Yearly Overview');
    expect(csvRes.text).toContain('House Downpayment');

    // 7. Export PDF
    const pdfRes = await request(app)
      .get(`/api/v1/analytics/export?format=pdf&rangeType=current_month`)
      .set('Authorization', `Bearer ${token}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers['content-type']).toContain('application/pdf');
    expect(pdfRes.body.subarray(0, 5).toString()).toBe('%PDF-');
  });
});
