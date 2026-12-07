# MoneyMate — Personal Finance Management SaaS Platform

MoneyMate is a full-stack personal finance management platform built with the MERN stack (**MongoDB, Express.js, React + Vite, Node.js**), Tailwind CSS, Recharts, and a provider-independent AI Finance Assistant.

## Architecture & Documentation

Detailed engineering documentation lives in [`docs/`](./docs/README.md):
- [System Architecture](./docs/01-architecture.md)
- [Database Schema & Indexes](./docs/02-database-schema.md)
- [REST API Specification](./docs/03-api-specification.md)
- [Authentication & Security](./docs/04-auth-and-security.md)
- [Financial Calculations & Validation](./docs/05-financial-rules-and-validation.md)
- [AI Assistant Architecture](./docs/06-ai-assistant-architecture.md)
- [Frontend Architecture](./docs/07-frontend-architecture.md)
- [Development Roadmap](./docs/08-roadmap.md)

## Implemented Features

1. **Authentication & Security**: `bcrypt` password hashing, short-lived JWT access tokens (in-memory on client), rotating `HttpOnly` refresh cookies with family reuse detection, strict `userId` ownership isolation, RBAC (`user` / `admin`), NoSQL operator key filtering, Helmet, CORS allowlist, and rate limiting.
2. **Transactions & Categories**: CRUD for `income`, `expense`, `refund` (offsets category spend without inflating income), and `transfer` (excluded from income/expense/budget totals), custom categories, search, filters, pagination, and formula-safe CSV export.
3. **Budgets & Alerts**: Monthly category caps with dynamic `spentMinor` calculation, automatic recalculation on transaction edits/deletes, copy-previous-month, and deduplicated notifications at `50%`, `75%`, `90%`, `100%`, and `>100%` thresholds.
4. **Savings Goals & Contributions**: Multi-goal tracking, contributions and withdrawals (`transfer`-backed so savings never double-count as expenses), contribution history, and milestone alerts (`25%`, `50%`, `75%`, `100%`).
5. **Financial Analytics & Reporting**: Filtered analytics (`current_month`, `previous_month`, `custom`, `yearly`) with Recharts bar/donut/line/area charts, budget & goal progress indicators, and server-generated **CSV & PDF** report exports.
6. **AI Finance Assistant**: Provider-independent adapter (`openai_compatible`, `anthropic`, `gemini`), PII-minimized read-only financial context, verified insight cards, non-AI deterministic fallback summaries, per-user rate/token limits, and configurable conversation history privacy.
7. **Recurring Transactions, Notifications, Settings & Admin**: Recurring schedule execution (`POST /api/v1/recurring/process-due`), notification center, currency/timezone/cycle preferences, and admin user/role management.

## Local Development

### Prerequisites
- Node.js 20+ (tested on v24.19.0)
- MongoDB 7+ (or MongoDB Atlas M0 connection string)

### 1. Backend Setup
```bash
cd server
cp .env.example .env
# Edit .env with MONGO_URI, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET
npm install
npm run dev
```

### 2. Frontend Setup
```bash
cd client
cp .env.example .env
# Set VITE_API_BASE_URL=http://localhost:5000/api/v1
npm install
npm run dev
```

### 3. Running Tests
```bash
# Backend integration tests (runs against mongodb-memory-server)
npm --prefix server test

# Frontend unit/UI tests & production build
npm --prefix client test
npm --prefix client run build
```

## Environment Variables

### Backend (`server/.env`)
| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `NODE_ENV` | Yes | `development` | `development`, `test`, or `production` |
| `PORT` | No | `5000` | HTTP server listen port |
| `MONGO_URI` | Yes | — | MongoDB connection URI (Atlas SRV or local) |
| `CORS_ORIGIN` | Yes | `http://localhost:5173` | Comma-separated allowed frontend origins |
| `COOKIE_SAME_SITE` | Prod | `none` (prod) / `lax` (dev) | Use `none` with HTTPS when frontend & backend are on different domains |
| `JWT_ACCESS_SECRET` | Yes | — | Random secret (>= 32 chars) for signing access JWTs |
| `JWT_REFRESH_SECRET` | Yes | — | Random secret (>= 32 chars) |
| `JWT_ACCESS_EXPIRES_IN` | No | `15m` | Access token TTL |
| `JWT_REFRESH_DAYS` | No | `7` | Refresh session TTL in days |
| `BCRYPT_ROUNDS` | No | `12` | bcrypt cost factor |
| `AI_PROVIDER` | No | `openai_compatible` | `openai_compatible`, `anthropic`, or `gemini` |
| `AI_MODEL` | No | `gpt-4o-mini` | Model identifier for selected provider |
| `AI_API_KEY` | No | `""` | Provider API key (if omitted, deterministic non-AI summaries are used) |
| `AI_BASE_URL` | No | Provider default | Custom base URL (e.g. OpenRouter, Groq, Ollama) |
| `AI_MAX_TOKENS` | No | `700` | Max completion tokens (`100..1500`) |
| `AI_TIMEOUT_MS` | No | `20000` | Upstream LLM request timeout in ms |

### Frontend (`client/.env`)
| Variable | Required | Default | Description |
| :--- | :--- | :--- | :--- |
| `VITE_API_BASE_URL` | Yes | `http://localhost:5000/api/v1` | Public URL of the deployed MoneyMate API `/api/v1` |

## Production Deployment Guide (Free-Tier Stack)

Verified free-tier architecture and limits:
- **Database — MongoDB Atlas M0 (Free)**: 512 MB storage (data + indexes), 500 concurrent connections, 100 CRUD ops/sec, no automated backups. Server enforces `maxPoolSize: 10` to stay well inside limits.
- **Backend — Render Free Web Service** (`render.yaml`): 750 hours/month, 512 MB RAM, sleeps after 15 minutes of inactivity (~50–60s cold start), ephemeral disk. Health check configured at `/api/v1/health`.
- **Frontend — Vercel Hobby** (`client/vercel.json`): 100 GB/month Fast Data Transfer, 1M CDN requests/month, non-commercial/personal evaluation use only (upgrade to Pro for commercial SaaS).

### Step-by-Step Deployment
1. **GitHub**: Push this repository to GitHub (`git init`, verify `.env` is ignored via `.gitignore`, commit & push).
2. **MongoDB Atlas**: Create an M0 cluster, create a database user, allow network access (or Render outbound IPs), and copy the `mongodb+srv://...` URI.
3. **Render (Backend)**: Connect the GitHub repo as a Blueprint (`render.yaml`) or Web Service with root directory `server`, build `npm ci --omit=dev`, start `npm start`, health check `/api/v1/health`, and set `MONGO_URI`, `CORS_ORIGIN` (your Vercel URL), `COOKIE_SAME_SITE=none`, and optional `AI_API_KEY`.
4. **Vercel (Frontend)**: Import the GitHub repo with Root Directory `client`, Framework `Vite`, set `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api/v1`, and deploy (`client/vercel.json` handles SPA routing).
5. **Verify Live**: Confirm `GET https://<api>/api/v1/health` returns `{"success":true,"data":{"status":"ok","database":"connected"}}`, then register a user, add a transaction, and confirm refresh persistence works across reloads.
