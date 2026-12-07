# 05 — Financial Calculations & Data Validation Rules

## 1. Monetary Representation & Arithmetic

- **Canonical Unit**: All stored and computed monetary values use **integer minor units** (`amountMinor`, `limitMinor`, `targetAmountMinor`, `currentAmountMinor`).
- **Conversion at Boundaries**:
  - Frontend converts user decimal input (e.g., `"49.99"`) to integer minor units (`4999`) using string-split decimal parsing (never `parseFloat(val) * 100`, which suffers from `19.99 * 100 === 1998.9999999999998`).
  - Currency decimals map (default `2`, `0` for `JPY`/`KRW`, `3` for `BHD`/`KWD`) is shared consistently between client formatter and server validation.
- **Rounding Policy**: Percentage calculations (e.g., savings rate, budget utilization) round to **1 decimal place** (`Math.round(pct * 10) / 10`) for display; monetary totals remain exact integers.

## 2. Period & Timezone Boundaries

- Each user configures `timezone` (e.g., `'Asia/Kolkata'`, `'America/New_York'`) and `monthStartDay` (`1..28`, default `1`).
- For a given `periodKey` (`YYYY-MM`):
  - Period starts at `00:00:00.000` on `monthStartDay` of `YYYY-MM` in the user's `timezone` (converted to UTC `Date` for MongoDB range queries).
  - Period ends exclusively (`$lt`) at `00:00:00.000` on `monthStartDay` of the following month in the user's `timezone`.
- All transaction `occurredAt` timestamps are stored in UTC and evaluated against the user's localized period boundaries.

## 3. Core Financial Formulas

### 3.1 Cashflow & Savings Rate
- $\text{Total Income} = \sum \text{amountMinor}$ where `type === 'income'` in period
- $\text{Total Expense} = \sum \text{amountMinor}$ where `type === 'expense'` in period
- $\text{Net Cashflow} = \text{Total Income} - \text{Total Expense}$
- $\text{Savings Rate (\%)} = \begin{cases} \frac{\text{Net Cashflow}}{\text{Total Income}} \times 100 & \text{if Total Income} > 0 \\ 0 & \text{otherwise} \end{cases}$

### 3.2 Budget Utilization & Status
For each budget `(categoryId, periodKey)`:
- $\text{spentMinor} = \sum \text{transactions.amountMinor}$ matching `{ userId, categoryId, type: 'expense', occurredAt: [start, end) }`
- $\text{remainingMinor} = \text{limitMinor} - \text{spentMinor}$ (may be negative if over budget)
- $\text{utilizationPct} = \frac{\text{spentMinor}}{\text{limitMinor}} \times 100$
- **Status Classification**:
  - `on_track`: `utilizationPct < alertThresholdPct`
  - `warning`: `alertThresholdPct <= utilizationPct < 100`
  - `exceeded`: `utilizationPct >= 100`
- **Alert Trigger Rule**: Whenever a transaction is created, updated, or deleted in a budgeted `(categoryId, periodKey)`, re-evaluate `utilizationPct`:
  - Crosses `>= alertThresholdPct` and `< 100` and `lastAlertLevel === 'none'` → emit `budget_warning`, set `lastAlertLevel = 'warning'`.
  - Crosses `>= 100` and `lastAlertLevel !== 'exceeded'` → emit `budget_exceeded`, set `lastAlertLevel = 'exceeded'`.

### 3.3 Daily Spending Pace
- $\text{expectedDailySpendMinor} = \frac{\text{totalBudgetLimitMinor}}{\text{daysInPeriod}}$
- $\text{actualAverageDailySpendMinor} = \frac{\text{spentToDateMinor}}{\text{elapsedDaysInPeriod}}$
- $\text{projectedPeriodSpendMinor} = \text{actualAverageDailySpendMinor} \times \text{daysInPeriod}$

### 3.4 Savings Goals & Projections
- $\text{remainingMinor} = \max(0, \text{targetAmountMinor} - \text{currentAmountMinor})$
- $\text{progressPct} = \min\left(100, \frac{\text{currentAmountMinor}}{\text{targetAmountMinor}} \times 100\right)$
- If `targetDate` is set and in the future (`monthsRemaining >= 1`):
  - $\text{requiredMonthlyMinor} = \lceil \frac{\text{remainingMinor}}{\text{monthsRemaining}} \rceil$
- **Milestone Alerts**: Crossing `25%`, `50%`, `75%`, or `100%` (checked against `milestonesNotified`) generates a single `goal_milestone` or `goal_completed` notification per threshold.

## 4. Data Validation Rules

| Domain | Validation Rule |
| :--- | :--- |
| **Money Amounts** | Must be finite integer (`Number.isSafeInteger`), `> 0` for transactions/budgets/targets/contributions; `<= 1_000_000_000_00` (anti-overflow upper bound) |
| **Transaction Category Match** | `category.type` **must equal** `transaction.type`; archived categories cannot be assigned to new transactions |
| **Transaction Date** | Valid ISO-8601 date; cannot be before `1970-01-01` or more than 1 year in the future |
| **Budget Category** | Must reference an active `expense` category owned by the user; `periodKey` must match `^\d{4}-(0[1-9]|1[0-2])$` |
| **Budget Threshold** | Integer `50 <= alertThresholdPct <= 100` |
| **Goal Contribution** | Positive integer; if `goalId` is linked to an expense/contribution transaction, deleting the transaction reverses the contribution (floored at `0`) |
| **Tags** | Max 8 tags per transaction; each trimmed, lowercased, `^[a-z0-9_-]{1,24}$` |
| **Unknown Fields** | Request validators strip or reject unrecognized fields (`abortEarly: false`) |
