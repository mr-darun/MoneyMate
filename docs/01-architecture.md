# 01 — System Architecture & Project Structure

## 1. Architectural Overview

MoneyMate follows a **decoupled client-server architecture** organized inside a single repository with strict boundaries between the presentation layer (`client/`), the API/domain layer (`server/`), and documentation (`docs/`).

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           Client (React + Vite)                         │
│  Tailwind CSS + Design Tokens │ Recharts │ Axios (with refresh queue)   │
└──────────────────────────────────┬──────────────────────────────────────┘
                                   │ HTTPS / JSON + HttpOnly Cookie
                                   ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                     API Gateway / Express App (Node.js)                 │
│  Helmet │ CORS │ Rate Limiter │ Request ID │ Auth Middleware │ Validator│
├──────────────────────────────────┬──────────────────────────────────────┤
│        Domain Controllers        │        AI Orchestration Layer        │
│  Auth, Transactions, Budgets,    │  Provider-Independent LLM Adapter    │
│  Goals, Analytics, Notifications │  (OpenAI / Anthropic / Gemini / etc.)│
├──────────────────────────────────┴──────────────────────────────────────┤
│                    Service & Financial Engine Layer                     │
│  Integer Minor-Unit Math │ Budget/Goal Evaluators │ Alert Triggers       │
├─────────────────────────────────────────────────────────────────────────┤
│                    Data Access Layer (Mongoose ODM)                     │
│        Strict userId-scoped queries, indexes, lean projections          │
└──────────────────────────────────┬──────────────────────────────────────┘
                                   │ Mongoose / TLS
                                   ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                                 MongoDB                                 │
│  users, categories, transactions, budgets, savings_goals,               │
│  notifications, ai_threads, refresh_tokens                              │
└─────────────────────────────────────────────────────────────────────────┘
```

## 2. Separation of Responsibilities

| Concern | Frontend (`client/`) | Backend (`server/`) |
| :--- | :--- | :--- |
| **UI & UX State** | Routing, forms, modal state, responsive layout, theme tokens, chart rendering | None |
| **Input Validation** | Immediate UX feedback (field hints, formatting, required checks) | Authoritative schema validation, coercion, boundary & business-rule enforcement |
| **Financial Calculations** | Display formatting (minor units → localized currency string) | Authoritative aggregations, budget utilization, savings rate, projections |
| **Authentication** | Memory-held access token, silent refresh via interceptor, route guards | Password hashing (`bcrypt`), token issuance/rotation, revocation, ownership checks |
| **Notifications** | Toast feedback, notification bell polling/fetch, read/dismiss actions | Event-driven generation (budget threshold crossed, goal milestone, recurring due) |
| **AI Assistant** | Chat UI, thread selection, disclaimer & structured action cards | Prompt assembly, user-scoped financial summary injection, LLM API calls, secret management |
| **Secrets & Keys** | Never stored or bundled (`VITE_*` limited strictly to public API base URL) | All DB URIs, JWT secrets, and LLM API keys stored in server environment variables |

## 3. Repository Directory Layout

```text
Personal Financial Dashboard - MoneyMate/
├── docs/                               # Architecture, specs, and roadmap (this directory)
├── client/                             # React + Vite frontend application
│   ├── public/
│   ├── src/
│   │   ├── app/                        # App shell, router, global providers
│   │   ├── assets/                     # Static icons, illustrations
│   │   ├── components/
│   │   │   ├── ui/                     # Primitive design system components (Button, Card, Input, Modal...)
│   │   │   ├── layout/                 # Sidebar, Topbar, PageHeader, AuthLayout
│   │   │   ├── charts/                 # Reusable Recharts wrappers (CashflowChart, CategoryDonut...)
│   │   │   └── feedback/               # Skeletons, EmptyState, ErrorBoundary, Toast
│   │   ├── features/                   # Feature-sliced modules
│   │   │   ├── auth/
│   │   │   ├── dashboard/
│   │   │   ├── transactions/
│   │   │   ├── budgets/
│   │   │   ├── goals/
│   │   │   ├── analytics/
│   │   │   ├── notifications/
│   │   │   ├── ai-assistant/
│   │   │   └── settings/
│   │   ├── hooks/                      # Shared hooks (useDebounce, usePagination, useCurrency)
│   │   ├── services/                   # Axios instance, interceptors, domain API clients
│   │   ├── styles/                     # Tailwind entry & custom CSS design tokens
│   │   └── utils/                      # Currency formatting, date helpers, validators
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
└── server/                             # Node.js + Express backend application
    ├── src/
    │   ├── config/                     # Env validation, DB connection, logger, CORS config
    │   ├── constants/                  # Enums, default categories, error codes
    │   ├── middleware/                 # auth, validate, errorHandler, rateLimiter, requestId
    │   ├── models/                     # Mongoose schemas & model indexes
    │   ├── modules/                    # Domain-driven vertical slices
    │   │   ├── auth/
    │   │   ├── users/
    │   │   ├── categories/
    │   │   ├── transactions/
    │   │   ├── budgets/
    │   │   ├── goals/
    │   │   ├── analytics/
    │   │   ├── notifications/
    │   │   └── ai/
    │   │       ├── providers/          # OpenAI, Anthropic, Gemini, OpenAI-compatible adapters
    │   │       ├── ai.context.js       # Read-only scoped financial snapshot builder
    │   │       ├── ai.service.js
    │   │       ├── ai.controller.js
    │   │       └── ai.routes.js
    │   ├── utils/                      # Money math, date/cycle helpers, AppError, asyncHandler
    │   ├── app.js                      # Express app assembly (middleware + routes)
    │   └── server.js                   # Process entry point & graceful shutdown
    ├── tests/                          # Unit and integration tests
    ├── .env.example
    └── package.json
```

## 4. Backend Layering Convention

Each module under `server/src/modules/<domain>/` follows a strict 4-layer responsibility chain:

1. **Routes (`*.routes.js`)**: Declares endpoints, applies auth/rate-limit middleware, attaches validation schemas.
2. **Validators (`*.validation.js`)**: Validates `req.body`, `req.query`, and `req.params`, rejecting unknown fields and malformed IDs.
3. **Controllers (`*.controller.js`)**: Extracts `req.user.id` and validated inputs, invokes services, formats HTTP responses. Zero database queries or business math.
4. **Services (`*.service.js`)**: Executes business rules, financial calculations, notification triggers, and user-scoped Mongoose queries.

## 5. Configuration & Environment Management

- **Startup Validation**: `server/src/config/env.js` validates all required environment variables at boot and fails fast with a descriptive error if critical secrets (`MONGO_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`) are missing.
- **No Hardcoded Defaults for Secrets**: Secrets never fall back to literal default strings.
- **Frontend Config**: `client/` reads only `VITE_API_BASE_URL` (and non-sensitive UI flags). No secret keys ever enter `client/`.

## 6. Cross-Cutting Concerns

- **Error Handling**: All operational errors throw a typed `AppError(statusCode, code, message, details)`. A centralized Express error middleware maps Mongoose validation/cast/duplicate-key errors and `AppError` instances into a uniform JSON payload without leaking stack traces in production.
- **Request Tracing**: Every request receives an `X-Request-Id` header for correlating client errors with server logs.
- **Graceful Shutdown**: `server.js` handles `SIGINT` and `SIGTERM`, draining HTTP connections and closing the MongoDB connection cleanly.
