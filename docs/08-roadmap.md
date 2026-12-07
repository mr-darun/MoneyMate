# 08 — Phased Development Roadmap

Each phase produces a working, verified slice of MoneyMate. No phase is marked complete until its functional and security checks pass.

## Phase 0 — Architecture & Planning (Current Phase)
- **Deliverables**: Complete documentation suite in `docs/` (`01` through `08`).
- **Gate**: User review and approval of architecture, schema, API contract, and roadmap before writing application code.

## Phase 1 — Foundation & Project Scaffolding
- **Backend (`server/`)**:
  - Initialize Node.js + Express project, ESM/CommonJS convention, ESLint/Prettier config, `.env.example`.
  - Implement `config/env.js` (fail-fast validation), `config/db.js` (MongoDB connection + graceful shutdown), `utils/AppError.js`, `utils/money.js`, `middleware/errorHandler.js`, `middleware/requestId.js`.
  - Implement `/api/v1/health`.
- **Frontend (`client/`)**:
  - Initialize Vite + React (JavaScript) + Tailwind CSS + `tokens.css`.
  - Set up `react-router-dom`, `apiClient.js`, and core UI primitives (`Button`, `Card`, `Input`, `Modal`, `Toast`).
- **Verification**: Backend starts cleanly and connects to MongoDB; frontend builds and renders health-check status.

## Phase 2 — Authentication, User Preferences & Categories
- **Backend**:
  - `users`, `refresh_tokens`, and `categories` Mongoose models + indexes.
  - Auth endpoints (`/register`, `/login`, `/refresh`, `/logout`, `/logout-all`, `/me`) with `bcrypt` and refresh token rotation + reuse detection.
  - Default category seeding on user registration.
  - User profile/preferences & category CRUD endpoints.
- **Frontend**:
  - `AuthContext` with silent refresh on boot, `ProtectedRoute`, Login & Register pages, Settings page (profile, currency, timezone, categories).
- **Verification**: Unit tests for token rotation/reuse detection and password hashing; end-to-end auth flow + strict `userId` isolation checks.

## Phase 3 — Transactions Ledger & Financial Engine Core
- **Backend**:
  - `transactions` Mongoose model + indexes.
  - Transaction CRUD + summary + filtered pagination + formula-safe CSV export.
  - Server-side validation (category type match, integer minor units, timezone period helpers).
- **Frontend**:
  - `MoneyInput` component, Transactions page with filter bar, sortable `DataTable`, Create/Edit modal, delete confirmation, and CSV export.
- **Verification**: API tests for filtering, pagination, validation errors, and ownership enforcement (`404` on cross-user IDs).

## Phase 4 — Budgeting, Savings Goals & Notifications
- **Backend**:
  - `budgets`, `savings_goals`, and `notifications` models.
  - Dynamic budget `spentMinor` aggregation, copy-previous-month, threshold alert triggers (`budget_warning`, `budget_exceeded`).
  - Goal contribution endpoint with optional linked transaction + milestone alerts (`25%`, `50%`, `75%`, `100%`).
  - Notification list, mark-read, mark-all-read, dismiss endpoints.
- **Frontend**:
  - Budgets page, Goals page with contribution modal, Topbar Notification Bell drawer with unread badge.
- **Verification**: Verify transaction create/update/delete updates budget utilization accurately and emits deduplicated notifications.

## Phase 5 — Dashboard & Financial Analytics (Recharts)
- **Backend**:
  - `/analytics/overview`, `/analytics/cashflow`, `/analytics/category-breakdown`, `/analytics/spending-pace` aggregation pipelines.
- **Frontend**:
  - Reusable Recharts components (`CashflowBarChart`, `CategoryDonutChart`, `SpendingPaceAreaChart`, `SavingsProgressChart`).
  - Executive Dashboard (`/`) and deep-dive Analytics page (`/analytics`).
- **Verification**: Verify aggregation totals reconcile 1:1 with raw transaction sums across custom `monthStartDay` and timezones.

## Phase 6 — AI Finance Assistant (Provider-Independent)
- **Backend**:
  - `ai_threads` model, `ai.provider.factory.js`, adapters (`openaiCompatible`, `anthropic`, `gemini`).
  - `ai.context.js` snapshot builder + read-only scoped tools (`ai.tools.js`) + per-user AI rate limiter.
- **Frontend**:
  - AI Assistant chat workspace (`/assistant`), thread management, starter prompts, markdown rendering, financial disclaimer, graceful error state if provider is unconfigured.
- **Verification**: Verify provider switching via `.env`, confirm zero `userId` cross-leakage, verify prompt-injection delimiting and error handling when provider keys are absent.

## Phase 7 — Hardening, Automated Testing & Production Readiness
- **Scope**:
  - Security audit (headers, CORS, rate limits, bundle scan confirming zero leaked secrets).
  - Automated backend integration tests (`vitest` / `jest` + `supertest`) covering auth, financial calculations, budgets, goals, and ownership isolation.
  - Frontend build verification, responsive/accessibility audit (keyboard nav, contrast, mobile layout), and deployment documentation (`README.md` runbook).
