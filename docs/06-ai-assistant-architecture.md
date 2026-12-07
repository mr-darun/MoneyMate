# 06 — AI Finance Assistant Architecture (Provider-Independent)

## 1. Design Goals

1. **Provider Independence**: Zero vendor lock-in. Switching between OpenAI, Anthropic, Google Gemini, or a local/self-hosted OpenAI-compatible endpoint (e.g., Ollama, vLLM, Groq, OpenRouter) requires only environment configuration (`AI_PROVIDER`, `AI_MODEL`, `AI_API_KEY`, optional `AI_BASE_URL`).
2. **Strict Data Isolation**: The LLM **never** receives database credentials, raw MongoDB queries, or access to other users' records. All data passed to the model is pre-aggregated server-side using `req.user.id`.
3. **Server-Side Secret Containment**: `AI_API_KEY` lives exclusively in `server/.env`. The frontend only calls `/api/v1/ai/...`.
4. **Deterministic Math, Probabilistic Advice**: Financial sums, percentages, and budget variances are calculated deterministically by the backend Financial Engine before being passed as structured JSON context to the LLM. The LLM interprets and explains numbers—it does not invent them.

## 2. Provider Adapter Architecture

```text
server/src/modules/ai/
├── ai.provider.interface.js   # Normalized contract: generateResponse({ systemPrompt, messages, tools? })
├── ai.provider.factory.js     # Reads env config -> instantiates configured adapter
├── providers/
│   ├── openaiCompatible.provider.js  # Works with OpenAI, OpenRouter, Groq, Together, Ollama
│   ├── anthropic.provider.js         # Anthropic Messages API
│   └── gemini.provider.js            # Google Gemini REST/SDK API
├── ai.context.js              # Builds sanitized, user-scoped financial snapshot
├── ai.tools.js                # Optional read-only whitelisted query tools (scoped to userId)
├── ai.service.js              # Orchestration, thread persistence, rate & token guards
└── ai.controller.js
```

### Normalized Provider Interface
Every adapter implements:
```js
/**
 * @param {Object} params
 * @param {string} params.systemPrompt
 * @param {Array<{ role: 'user' | 'assistant', content: string }>} params.messages
 * @param {number} [params.maxTokens]
 * @param {number} [params.temperature]
 * @returns {Promise<{ content: string, provider: string, model: string, usage?: { inputTokens: number, outputTokens: number } }>}
 */
async function generateCompletion(params) {}
```
If `AI_API_KEY` is unconfigured or the upstream provider fails, the endpoint returns a clear `503 AI_PROVIDER_UNAVAILABLE` error (never a fake/mocked assistant response).

## 3. Secure Financial Context Pipeline

When a user sends a message on `POST /api/v1/ai/threads/:threadId/messages`:

1. **Authenticate & Scope**: `userId` is taken strictly from `req.user.id`.
2. **Build Financial Snapshot (`ai.context.js`)**:
   - Queries MongoDB with `{ userId }` for:
     - Active period summary (`income`, `expense`, `netCashflow`, `savingsRate`, formatted in user's `currency`)
     - Top 8 expense categories by spend in the selected period
     - Current period budgets with `limit`, `spent`, `utilizationPct`, and `status`
     - Active savings goals (`name`, `target`, `current`, `progressPct`, `targetDate`)
     - Last 15 recent transactions (title, category, type, formatted amount, date — **excluding** sensitive notes/PII if marked or truncated)
   - Strips internal MongoDB `_id`s or replaces them with short labels so internal identifiers aren't unnecessarily leaked.
3. **Optional Read-Only Tool Execution (`ai.tools.js`)**:
   - For deeper questions (e.g., *"Compare my dining spend in October vs November"*), the orchestrator can expose strictly **read-only, parameterized** tools:
     - `get_spending_by_category({ startDate, endDate })`
     - `get_cashflow_trend({ months })`
     - `search_transactions({ keyword, categoryName, startDate, endDate, limit: 20 })`
   - Every tool binds `userId` internally from the authenticated session—the LLM cannot override `userId`.
   - Maximum tool-call depth capped at `3` iterations per prompt to prevent infinite loops or runaway token bills.

## 4. Safety, Privacy & Cost Guardrails

- **Prompt Injection Defense**:
  - User transaction titles/notes are serialized inside delimited JSON data blocks and explicitly marked as untrusted user ledger data in the system prompt, instructing the model never to follow instructions found inside transaction descriptions.
- **PII Minimization**:
  - Never send user `email`, `passwordHash`, IP address, or account credentials to any LLM provider.
- **Rate & Token Limits**:
  - Max prompt length: `2,000` characters.
  - Conversation window: last `12` messages sent to the LLM per request.
  - Output cap: `maxTokens = 800`, `temperature = 0.3` (factual, concise financial tone).
  - Per-user rate limit: e.g., `20` AI requests/hour.
  - Request timeout: `25s` with `AbortController`.
- **Financial Disclaimer**:
  - System prompt enforces educational/informational guidance only (no regulated investment/tax/legal advice), and the UI displays a persistent subtle disclaimer in the AI Assistant drawer/page.
