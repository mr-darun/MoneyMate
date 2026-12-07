# 02 — Database Schema & Relationships

## 1. Design Principles

1. **Monetary Precision (Integer Minor Units)**: All currency amounts are stored as **integers in the currency's smallest unit** (e.g., cents for `USD`, paise for `INR` — `amountMinor: 12550` represents `$125.50`). This eliminates IEEE-754 floating-point rounding drift in aggregations, budgets, and goal tracking.
2. **Strict Multi-Tenant User Isolation**: Every domain document (`categories`, `transactions`, `budgets`, `savings_goals`, `notifications`, `ai_threads`, `refresh_tokens`) stores an indexed `userId` (`ObjectId` referencing `users._id`). All queries must include `userId` in the filter predicate.
3. **Referential Integrity & Soft Archival**: Deleting a category used by historical transactions should archive (`isArchived: true`) rather than orphan transaction records, or require reassignment. Deleting a user cascades cleanup across all user-owned collections inside a transaction/batch cleanup service.
4. **Timestamps**: All collections enable `{ timestamps: true }` (`createdAt`, `updatedAt` in UTC).

## 2. Entity-Relationship Diagram

```mermaid
erDiagram
    USERS ||--o{ REFRESH_TOKENS : owns
    USERS ||--o{ CATEGORIES : defines
    USERS ||--o{ TRANSACTIONS : records
    USERS ||--o{ BUDGETS : sets
    USERS ||--o{ SAVINGS_GOALS : tracks
    USERS ||--o{ NOTIFICATIONS : receives
    USERS ||--o{ AI_THREADS : conducts

    CATEGORIES ||--o{ TRANSACTIONS : classifies
    CATEGORIES ||--o{ BUDGETS : scopes
    SAVINGS_GOALS ||--o{ TRANSACTIONS : "funded by (optional)"
    BUDGETS ||--o{ NOTIFICATIONS : "triggers (optional)"
    SAVINGS_GOALS ||--o{ NOTIFICATIONS : "triggers (optional)"
```

## 3. Collection Specifications

### 3.1 `users`
Stores account identity, authentication credentials, and financial preferences.

| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | PK | Auto-generated |
| `name` | `String` | Required, trim, 2–80 chars | Display name |
| `email` | `String` | Required, unique, lowercase, trim | Validated email format |
| `passwordHash` | `String` | Required, `select: false` | `bcrypt` hash (cost >= 12) |
| `currency` | `String` | Default `'USD'`, ISO-4217 uppercase (3 chars) | Primary display & ledger currency |
| `timezone` | `String` | Default `'UTC'`, valid IANA timezone | Used for billing cycle & monthly boundaries |
| `monthStartDay` | `Number` | Integer `1..28`, default `1` | Custom budget cycle start day |
| `monthlyIncomeTargetMinor` | `Number` | Integer `>= 0`, default `0` | Optional baseline for analytics/AI |
| `notificationPreferences` | `Object` | `{ budgetAlerts: true, goalMilestones: true, weeklyDigest: true }` | Controls alert generation |
| `isActive` | `Boolean` | Default `true` | Soft disable support |
| `lastLoginAt` | `Date` | Nullable | Security audit metadata |

**Indexes:**
- `{ email: 1 }` (`unique: true`)

---

### 3.2 `refresh_tokens`
Enables refresh token rotation, session revocation, and reuse detection.

| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | PK | Auto-generated |
| `userId` | `ObjectId` | Ref `users`, required, indexed | Session owner |
| `tokenHash` | `String` | Required, unique | SHA-256 hash of opaque/JWT refresh token |
| `familyId` | `String` | Required, indexed | Rotation chain identifier for reuse detection |
| `expiresAt` | `Date` | Required | TTL expiration timestamp |
| `revokedAt` | `Date` | Nullable | Set on logout, rotation, or reuse detection |
| `replacedByTokenHash` | `String` | Nullable | Audit pointer to successor token |
| `userAgent` | `String` | Optional, max 256 chars | Session device label |
| `ipAddress` | `String` | Optional, max 64 chars | Audit metadata |

**Indexes:**
- `{ tokenHash: 1 }` (`unique: true`)
- `{ userId: 1, revokedAt: 1 }`
- `{ expiresAt: 1 }` (`expireAfterSeconds: 0` — MongoDB TTL index)

---

### 3.3 `categories`
User-owned and seeded default income/expense categories.

| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | PK | Auto-generated |
| `userId` | `ObjectId` | Ref `users`, required | Owner (default categories are cloned per user on signup so users can customize freely) |
| `name` | `String` | Required, trim, 1–40 chars | e.g., `Groceries`, `Salary`, `Housing` |
| `normalizedName` | `String` | Required, lowercase | Prevents case-duplicate names per user+type |
| `type` | `String` | Enum `['income', 'expense']`, required | Enforces type compatibility with transactions & budgets |
| `color` | `String` | Hex `#RRGGBB`, default `'#6366F1'` | Chart & badge color |
| `icon` | `String` | Default `'tag'`, 1–32 chars | Semantic icon identifier |
| `isDefault` | `Boolean` | Default `false` | Seeded on registration |
| `isArchived` | `Boolean` | Default `false` | Preserves historical transaction references |

**Indexes:**
- `{ userId: 1, type: 1, normalizedName: 1 }` (`unique: true`)
- `{ userId: 1, isArchived: 1 }`

---

### 3.4 `transactions`
Core ledger of income and expense events.

| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | PK | Auto-generated |
| `userId` | `ObjectId` | Ref `users`, required | Owner |
| `categoryId` | `ObjectId` | Ref `categories`, required | Must belong to `userId` and match `type` |
| `goalId` | `ObjectId` | Ref `savings_goals`, nullable | Optional link when transaction funds/withdraws a goal |
| `type` | `String` | Enum `['income', 'expense']`, required | Transaction direction |
| `amountMinor` | `Number` | Integer `> 0`, required | Strictly positive; sign is determined by `type` |
| `currency` | `String` | ISO-4217 uppercase, required | Snapshot of user currency at entry time |
| `title` | `String` | Required, trim, 1–120 chars | Short description / merchant |
| `notes` | `String` | Optional, trim, max 500 chars | Extended memo |
| `occurredAt` | `Date` | Required | User-selected transaction date (UTC) |
| `paymentMethod` | `String` | Enum `['cash', 'debit_card', 'credit_card', 'bank_transfer', 'upi', 'wallet', 'other']`, default `'other'` | Payment channel |
| `tags` | `[String]` | Max 8 tags, each 1–24 chars | Normalized lowercase tags |
| `isRecurring` | `Boolean` | Default `false` | Metadata flag for recurring expenses/income |
| `recurrenceRule` | `Object` | Nullable `{ frequency: 'weekly' | 'monthly' | 'yearly', nextDueAt: Date }` | Required if `isRecurring: true` |

**Indexes:**
- `{ userId: 1, occurredAt: -1 }` (Primary ledger & date-range query)
- `{ userId: 1, type: 1, occurredAt: -1 }` (Income/expense aggregations)
- `{ userId: 1, categoryId: 1, occurredAt: -1 }` (Budget spend aggregation & category drill-down)
- `{ userId: 1, goalId: 1 }` (Goal contribution history)

---

### 3.5 `budgets`
Monthly (or period-scoped) spending caps by category.

| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | PK | Auto-generated |
| `userId` | `ObjectId` | Ref `users`, required | Owner |
| `categoryId` | `ObjectId` | Ref `categories`, required | Must belong to `userId` and have `type === 'expense'` |
| `periodType` | `String` | Enum `['monthly']`, default `'monthly'` | Extensible to `'weekly'` or `'yearly'` later |
| `periodKey` | `String` | Required, pattern `YYYY-MM` | e.g., `'2026-12'` |
| `limitMinor` | `Number` | Integer `> 0`, required | Spending limit in minor units |
| `alertThresholdPct` | `Number` | Integer `50..100`, default `80` | Triggers warning notification when crossed |
| `lastAlertLevel` | `String` | Enum `['none', 'warning', 'exceeded']`, default `'none'` | Deduplicates repeated notifications for the same threshold |
| `notes` | `String` | Optional, max 250 chars | Optional budget note |

> [!NOTE]
> `spentMinor` is **computed dynamically** from `transactions` matching `{ userId, categoryId, type: 'expense' }` within the budget period rather than stored as a mutable counter, preventing race conditions and drift on transaction edits/deletes.

**Indexes:**
- `{ userId: 1, periodKey: 1, categoryId: 1 }` (`unique: true` — one budget per category per period)
- `{ userId: 1, periodKey: -1 }`

---

### 3.6 `savings_goals`
Target-based savings milestones.

| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | PK | Auto-generated |
| `userId` | `ObjectId` | Ref `users`, required | Owner |
| `name` | `String` | Required, trim, 1–80 chars | e.g., `Emergency Fund` |
| `targetAmountMinor` | `Number` | Integer `> 0`, required | Target amount |
| `currentAmountMinor` | `Number` | Integer `>= 0`, default `0` | Updated atomically via contribution service |
| `currency` | `String` | ISO-4217 uppercase, required | Snapshot of user currency |
| `targetDate` | `Date` | Nullable | Optional target deadline |
| `priority` | `String` | Enum `['low', 'medium', 'high']`, default `'medium'` | Display & AI prioritization |
| `status` | `String` | Enum `['active', 'completed', 'paused']`, default `'active'` | Automatically transitions to `'completed'` when `currentAmountMinor >= targetAmountMinor` |
| `milestonesNotified` | `[Number]` | Default `[]` | Tracks notified percentages (`[25, 50, 75, 100]`) |
| `color` | `String` | Hex `#RRGGBB`, default `'#10B981'` | UI accent |
| `icon` | `String` | Default `'piggy-bank'` | UI icon |

**Indexes:**
- `{ userId: 1, status: 1, targetDate: 1 }`

---

### 3.7 `notifications`
Persistent in-app alerts generated by system events.

| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | PK | Auto-generated |
| `userId` | `ObjectId` | Ref `users`, required | Recipient |
| `type` | `String` | Enum `['budget_warning', 'budget_exceeded', 'goal_milestone', 'goal_completed', 'recurring_reminder', 'system']`, required | Notification classification |
| `severity` | `String` | Enum `['info', 'warning', 'critical', 'success']`, required | UI styling level |
| `title` | `String` | Required, max 120 chars | Short headline |
| `message` | `String` | Required, max 500 chars | Actionable message |
| `relatedEntity` | `Object` | `{ kind: 'budget' | 'goal' | 'transaction' | null, id: ObjectId | null }` | Deep-link target in frontend |
| `isRead` | `Boolean` | Default `false` | Read status |
| `readAt` | `Date` | Nullable | Timestamp when read |
| `dedupeKey` | `String` | Optional | Prevents duplicate alerts for same event |

**Indexes:**
- `{ userId: 1, isRead: 1, createdAt: -1 }`
- `{ userId: 1, dedupeKey: 1 }` (`unique: true, sparse: true`)

---

### 3.8 `ai_threads`
Persists user conversations with the AI Finance Assistant.

| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | PK | Auto-generated |
| `userId` | `ObjectId` | Ref `users`, required | Owner |
| `title` | `String` | Default `'New Financial Chat'`, max 100 chars | Auto-summarized from first prompt |
| `messages` | `[Subdocument]` | Max 50 messages per thread (or archived beyond) | `{ role: 'user' | 'assistant', content: String, provider: String, model: String, toolActions: [String], createdAt: Date }` |
| `lastMessageAt` | `Date` | Default `Date.now` | Sorting threads in sidebar |

**Indexes:**
- `{ userId: 1, lastMessageAt: -1 }`
