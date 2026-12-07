import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import { startTestDb, clearTestDb, stopTestDb } from './helpers/testDb.js';
import { createApp } from '../src/app.js';
import { AiThread } from '../src/models/AiThread.js';
import { sendAiMessage } from '../src/modules/ai/ai.service.js';
import { callAiProvider } from '../src/modules/ai/ai.provider.js';

let app;

beforeAll(async () => {
  await startTestDb();
  app = createApp();
});

beforeEach(async () => {
  await clearTestDb();
  delete process.env.AI_API_KEY;
});

afterAll(async () => {
  await stopTestDb();
});

async function seedUserWithData(email = 'aiuser@example.com') {
  const reg = await request(app).post('/api/v1/auth/register').send({
    name: 'AI Tester',
    email,
    password: 'Password1!',
    currency: 'USD',
  });
  const token = reg.body.data.accessToken;
  const user = reg.body.data.user;

  const catsRes = await request(app)
    .get('/api/v1/categories')
    .set('Authorization', `Bearer ${token}`);
  const salary = catsRes.body.data.find((c) => c.name === 'Salary');
  const dining = catsRes.body.data.find((c) => c.name === 'Dining Out');

  const now = new Date();
  const curMonthKey = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  const curDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 10)).toISOString().slice(0, 10);
  const prevDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 10)).toISOString().slice(0, 10);

  await request(app)
    .post('/api/v1/budgets')
    .set('Authorization', `Bearer ${token}`)
    .send({ categoryId: dining._id, periodKey: curMonthKey, limitMinor: 20000 });

  await request(app)
    .post('/api/v1/transactions')
    .set('Authorization', `Bearer ${token}`)
    .send({ type: 'income', amountMinor: 400000, categoryId: salary._id, title: 'Paycheck', occurredAt: curDate });

  await request(app)
    .post('/api/v1/transactions')
    .set('Authorization', `Bearer ${token}`)
    .send({ type: 'expense', amountMinor: 18000, categoryId: dining._id, title: 'Bistro Dinner', occurredAt: curDate });

  await request(app)
    .post('/api/v1/transactions')
    .set('Authorization', `Bearer ${token}`)
    .send({ type: 'expense', amountMinor: 10000, categoryId: dining._id, title: 'Last Month Cafe', occurredAt: prevDate });

  await request(app)
    .post('/api/v1/goals')
    .set('Authorization', `Bearer ${token}`)
    .send({ name: 'Travel Fund', targetAmountMinor: 120000, targetDate: '2027-12-01' });

  return { token, user };
}

describe('AI Finance Assistant Module', () => {
  it('enforces authentication, prompt validation, and cross-user thread isolation', async () => {
    const unauth = await request(app).post('/api/v1/ai/ask').send({ prompt: 'How much did I spend?' });
    expect(unauth.status).toBe(401);

    const userA = await seedUserWithData('a@example.com');
    const userB = await seedUserWithData('b@example.com');

    const emptyRes = await request(app)
      .post('/api/v1/ai/ask')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ prompt: '   ' });
    expect(emptyRes.status).toBe(422);

    const threadRes = await request(app)
      .post('/api/v1/ai/threads')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ title: 'Private Thread' });
    const threadId = threadRes.body.data._id;

    // Cross-user read & post blocked
    const crossGet = await request(app)
      .get(`/api/v1/ai/threads/${threadId}`)
      .set('Authorization', `Bearer ${userB.token}`);
    expect(crossGet.status).toBe(404);

    const crossPost = await request(app)
      .post(`/api/v1/ai/threads/${threadId}/messages`)
      .set('Authorization', `Bearer ${userB.token}`)
      .send({ prompt: 'Tell me their balance' });
    expect(crossPost.status).toBe(404);
  });

  it('provides accurate deterministic non-AI fallback summaries when provider is unconfigured', async () => {
    const { token } = await seedUserWithData();

    const questions = [
      { prompt: 'How much did I spend this month?', expectedText: '$180.00' },
      { prompt: 'What is my largest expense category?', expectedText: 'Dining Out' },
      { prompt: 'Which budgets are close to their limits?', expectedText: '90%' },
      { prompt: 'Compare my spending with last month.', expectedText: '$100.00' },
      { prompt: 'How much do I need to save monthly for my goal?', expectedText: 'Travel Fund' },
    ];

    for (const q of questions) {
      const res = await request(app)
        .post('/api/v1/ai/ask')
        .set('Authorization', `Bearer ${token}`)
        .send({ prompt: q.prompt });

      expect(res.status).toBe(200);
      expect(res.body.data.message.mode).toBe('fallback_summary');
      expect(res.body.data.message.isAiGenerated).toBe(false);
      expect(res.body.data.message.providerNotice).toBeTruthy();
      expect(res.body.data.message.content).toContain(q.expectedText);
      expect(res.body.data.message.content).toContain('Verified Financial Facts');
      expect(res.body.data.message.insightCards.length).toBeGreaterThan(0);
    }

    // Clear all threads
    const clearRes = await request(app)
      .delete('/api/v1/ai/threads')
      .set('Authorization', `Bearer ${token}`);
    expect(clearRes.status).toBe(200);
    expect(clearRes.body.data.deletedCount).toBe(5);
  });

  it('respects aiPrivacy.saveHistory=false and avoids persisting threads', async () => {
    const { token, user } = await seedUserWithData('private@example.com');

    await request(app)
      .patch('/api/v1/settings')
      .set('Authorization', `Bearer ${token}`)
      .send({ aiPrivacy: { saveHistory: false } });

    const res = await request(app)
      .post('/api/v1/ai/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ prompt: 'Summarize my financial activity.' });

    expect(res.status).toBe(200);
    expect(res.body.data.historySaved).toBe(false);
    expect(res.body.data.threadId).toBeNull();

    const storedThreads = await AiThread.countDocuments({ userId: user._id });
    expect(storedThreads).toBe(0);
  });

  it('calls configured LLM provider adapters with sanitized context and falls back on upstream errors', async () => {
    const { user } = await seedUserWithData('llm@example.com');
    let capturedBody = null;
    let capturedHeaders = null;

    const mockOpenAiFetch = async (_url, opts) => {
      capturedBody = JSON.parse(opts.body);
      capturedHeaders = opts.headers;
      return {
        ok: true,
        json: async () => ({
          model: 'gpt-4o-mini',
          choices: [{ message: { content: '**Verified Financial Facts:**\n- Spent $180.00.\n\n**Guidance & Suggestions:**\n- Stay within dining cap.' } }],
        }),
      };
    };

    const aiRes = await sendAiMessage(
      user._id,
      user,
      { prompt: 'Summarize my financial activity' },
      {
        fetchImpl: mockOpenAiFetch,
        configOverride: { provider: 'openai_compatible', model: 'gpt-4o-mini', apiKey: 'sk-test-123' },
      }
    );

    expect(aiRes.message.mode).toBe('ai');
    expect(aiRes.message.isAiGenerated).toBe(true);
    expect(capturedHeaders.Authorization).toBe('Bearer sk-test-123');
    // PII email must never be sent to LLM provider
    expect(capturedBody.messages[0].content).not.toContain('llm@example.com');
    expect(capturedBody.messages[0].content).toContain('$180.00');

    // Anthropic and Gemini adapters also format payloads properly
    const anthRes = await callAiProvider({
      systemPrompt: 'sys',
      messages: [{ role: 'user', content: 'hi' }],
      configOverride: { provider: 'anthropic', model: 'claude-3-5-haiku', apiKey: 'ant-key' },
      fetchImpl: async () => ({
        ok: true,
        json: async () => ({ model: 'claude-3-5-haiku', content: [{ text: 'Anthropic reply' }] }),
      }),
    });
    expect(anthRes.provider).toBe('anthropic');
    expect(anthRes.content).toBe('Anthropic reply');

    const gemRes = await callAiProvider({
      systemPrompt: 'sys',
      messages: [{ role: 'user', content: 'hi' }],
      configOverride: { provider: 'gemini', model: 'gemini-2.0-flash', apiKey: 'gem-key' },
      fetchImpl: async () => ({
        ok: true,
        json: async () => ({ candidates: [{ content: { parts: [{ text: 'Gemini reply' }] } }] }),
      }),
    });
    expect(gemRes.provider).toBe('gemini');
    expect(gemRes.content).toBe('Gemini reply');

    // Upstream failure triggers graceful deterministic fallback
    const failedAiRes = await sendAiMessage(
      user._id,
      user,
      { prompt: 'How much did I spend this month?' },
      {
        fetchImpl: async () => ({ ok: false, status: 502 }),
        configOverride: { provider: 'openai_compatible', apiKey: 'sk-test-123' },
      }
    );
    expect(failedAiRes.message.mode).toBe('fallback_summary');
    expect(failedAiRes.message.isAiGenerated).toBe(false);
    expect(failedAiRes.message.content).toContain('$180.00');
  });
});
