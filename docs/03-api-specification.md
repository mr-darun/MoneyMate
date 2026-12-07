# 03 — REST API Specification

## 1. API Conventions

- **Base URL**: `/api/v1`
- **Content-Type**: `application/json` (UTF-8)
- **Authentication**: `Authorization: Bearer <accessToken>` on all protected routes; refresh token carried in `HttpOnly`, `SameSite=Lax` (or `Strict`) cookie `mm_refresh`.
- **Standard Success Envelope**:
  ```json
  {
    "success": true,
    "data": {},
    "meta": {
      "requestId": "req_01J...",
      "pagination": { "page": 1, "limit": 20, "total": 84, "totalPages": 5 }
    }
  }
  ```
- **Standard Error Envelope**:
  ```json
  {
    "success": false,
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Human-readable summary",
      "details": [{ "field": "amountMinor", "message": "Must be a positive integer" }],
      "requestId": "req_01J..."
    }
  }
  ```

## 2. Health & Meta

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Public | Returns service liveness & MongoDB connection state |

## 3. Authentication (`/api/v1/auth`)

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/register` | Public | Create user, seed default categories, issue access token + refresh cookie |
| `POST` | `/auth/login` | Public | Verify credentials, issue access token + refresh cookie |
| `POST` | `/auth/refresh` | Cookie | Rotate refresh token and issue new access token |
| `POST` | `/auth/logout` | Cookie / Bearer | Revoke current refresh token family and clear cookie |
| `POST` | `/auth/logout-all` | Bearer | Revoke all active refresh tokens for current user |
| `GET` | `/auth/me` | Bearer | Return authenticated user profile |

## 4. User Profile & Preferences (`/api/v1/users`)

| Method | Path | Auth | Description |
| :--- | :--- | :--- | :--- |
| `PATCH` | `/users/me` | Bearer | Update `name`, `currency`, `timezone`, `monthStartDay`, `monthlyIncomeTargetMinor`, `notificationPreferences` |
| `PATCH` | `/users/me/password` | Bearer | Verify `currentPassword` and update `passwordHash` (revokes other sessions) |

## 5. Categories (`/api/v1/categories`)

| Method | Path | Auth | Query / Body | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/categories` | Bearer | `?type=income\|expense&includeArchived=false` | List user categories |
| `POST` | `/categories` | Bearer | `{ name, type, color, icon }` | Create custom category |
| `PATCH` | `/categories/:id` | Bearer | `{ name?, color?, icon?, isArchived? }` | Update/archive category (`type` immutable if transactions exist) |
| `DELETE` | `/categories/:id` | Bearer | — | Hard delete only if zero transactions/budgets reference it; otherwise `409 CONFLICT` |

## 6. Transactions (`/api/v1/transactions`)

| Method | Path | Auth | Query / Body | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/transactions` | Bearer | `?page=1&limit=20&type=&categoryId=&goalId=&search=&startDate=&endDate=&paymentMethod=&sort=-occurredAt` | Paginated, filtered ledger |
| `GET` | `/transactions/summary` | Bearer | `?startDate=&endDate=` | Period totals: `incomeMinor`, `expenseMinor`, `netMinor`, `count` |
| `GET` | `/transactions/:id` | Bearer | — | Fetch single transaction owned by user |
| `POST` | `/transactions` | Bearer | `{ type, amountMinor, categoryId, title, occurredAt, notes?, paymentMethod?, tags?, goalId?, isRecurring?, recurrenceRule? }` | Create transaction; triggers budget & goal evaluators |
| `PATCH` | `/transactions/:id` | Bearer | Partial editable fields | Update transaction; recalculates affected budgets |
| `DELETE` | `/transactions/:id` | Bearer | — | Delete transaction; reverses goal contribution if linked; recalculates budgets |
| `GET` | `/transactions/export` | Bearer | Same filter params as `GET /transactions` | Stream sanitized CSV export (formula-injection safe) |

## 7. Budgets (`/api/v1/budgets`)

| Method | Path | Auth | Query / Body | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/budgets` | Bearer | `?periodKey=2026-12` | List budgets enriched with `spentMinor`, `remainingMinor`, `utilizationPct`, `status` |
| `POST` | `/budgets` | Bearer | `{ categoryId, periodKey, limitMinor, alertThresholdPct?, notes? }` | Create budget for expense category |
| `PATCH` | `/budgets/:id` | Bearer | `{ limitMinor?, alertThresholdPct?, notes? }` | Update budget cap/threshold; re-evaluates alert state |
| `DELETE` | `/budgets/:id` | Bearer | — | Delete budget |
| `POST` | `/budgets/copy-previous` | Bearer | `{ fromPeriodKey, toPeriodKey }` | Clone budget limits from prior period (skipping existing) |

## 8. Savings Goals (`/api/v1/goals`)

| Method | Path | Auth | Query / Body | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/goals` | Bearer | `?status=active\|completed\|paused` | List goals with `progressPct`, `remainingMinor`, `requiredMonthlyMinor` |
| `POST` | `/goals` | Bearer | `{ name, targetAmountMinor, targetDate?, priority?, color?, icon? }` | Create savings goal |
| `PATCH` | `/goals/:id` | Bearer | `{ name?, targetAmountMinor?, targetDate?, priority?, status?, color?, icon? }` | Update goal metadata |
| `POST` | `/goals/:id/contribute` | Bearer | `{ amountMinor, occurredAt?, notes?, createTransaction? }` | Atomically increment `currentAmountMinor`; optionally log linked transaction; trigger milestone notifications |
| `DELETE` | `/goals/:id` | Bearer | — | Delete goal (unlinks transactions without deleting ledger history) |

## 9. Financial Analytics (`/api/v1/analytics`)

| Method | Path | Auth | Query | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/analytics/overview` | Bearer | `?periodKey=2026-12` | Dashboard KPIs: income, expense, net cashflow, savings rate, top categories, budget health |
| `GET` | `/analytics/cashflow` | Bearer | `?months=6` (or `startDate` & `endDate`, `granularity=day\|month`) | Time-series income vs expense vs net |
| `GET` | `/analytics/category-breakdown` | Bearer | `?type=expense&startDate=&endDate=` | Spend/income grouped by category with `%` share |
| `GET` | `/analytics/spending-pace` | Bearer | `?periodKey=2026-12` | Daily cumulative spend vs linear budget pace |

## 10. Notifications (`/api/v1/notifications`)

| Method | Path | Auth | Query / Body | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/notifications` | Bearer | `?unreadOnly=false&page=1&limit=20` | List notifications + `unreadCount` in meta |
| `PATCH` | `/notifications/:id/read` | Bearer | — | Mark single notification read |
| `PATCH` | `/notifications/read-all` | Bearer | — | Mark all user notifications read |
| `DELETE` | `/notifications/:id` | Bearer | — | Dismiss/delete notification |

## 11. AI Finance Assistant (`/api/v1/ai`)

| Method | Path | Auth | Query / Body | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/ai/threads` | Bearer | — | List user's chat threads (id, title, lastMessageAt) |
| `POST` | `/ai/threads` | Bearer | `{ title? }` | Create new conversation thread |
| `GET` | `/ai/threads/:threadId` | Bearer | — | Fetch messages in a thread |
| `POST` | `/ai/threads/:threadId/messages` | Bearer | `{ prompt, periodKey? }` | Send prompt; backend injects scoped financial snapshot, calls active LLM provider, persists & returns assistant response |
| `DELETE` | `/ai/threads/:threadId` | Bearer | — | Delete conversation thread |

## 12. HTTP Status Code Policy

- `200 OK` — Read/Update/Action succeeded
- `201 Created` — Resource created
- `400 Bad Request` — Malformed JSON or invalid syntax
- `401 Unauthorized` — Missing, expired, or invalid token
- `403 Forbidden` — Authenticated user lacks access (never reveal existence of another user's resource; prefer `404` or uniform `403` policy — MoneyMate returns `404` when querying by ID with `{ _id, userId }` filter)
- `404 Not Found` — Resource does not exist or is not owned by `req.user.id`
- `409 Conflict` — Duplicate email, duplicate category, duplicate period budget, or referenced category delete
- `422 Unprocessable Entity` — Schema/domain validation failure
- `429 Too Many Requests` — Rate limit exceeded (with `Retry-After` header)
- `502 Bad Gateway` / `503 Service Unavailable` — Upstream LLM provider failure/timeout
