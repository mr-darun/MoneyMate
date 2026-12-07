# 07 — Frontend Component & State Architecture

## 1. Technology Choices

- **Build Tool**: Vite + React 18+ (JavaScript)
- **Routing**: `react-router-dom`
- **Styling**: Tailwind CSS + custom CSS variables (`tokens.css`) for cohesive light/dark theme surfaces, typography, and subtle elevation
- **Charts**: Recharts wrapped in responsive, accessible domain components
- **HTTP**: Axios with centralized request/response interceptors
- **Icons**: `lucide-react` (lightweight tree-shakeable icon set)

## 2. Design System & Styling Strategy

- **Typography**: `Inter` (primary UI & tabular figures) and `Manrope` (headings & display figures), with `font-variant-numeric: tabular-nums` enforced on all monetary values, KPIs, and tables.
- **Custom CSS Design Tokens (`client/src/styles/tokens.css`)**:
  - **Dark Mode (`data-theme="dark"`)**:
    - Background: `#0B1120` | Sidebar: `#111827` | Cards: `#172033`
    - Primary Accent: `#10B981` | Secondary Accent: `#6366F1`
    - Text: `#F8FAFC` | Muted: `#94A3B8`
  - **Light Mode (`data-theme="light"`)**:
    - Background: `#F6F8FC` | Sidebar: `#FFFFFF` | Cards: `#FFFFFF`
    - Primary Accent: `#059669` | Secondary Accent: `#6366F1`
    - Text: `#111827` | Muted: `#64748B`
  - Persisted in `localStorage` (`moneymate_theme`) with `prefers-color-scheme` fallback and zero flash of unstyled theme on load.

## 3. Reusable Component Hierarchy

### 3.1 UI Primitives (`src/components/ui/`)
| Component | Purpose |
| :--- | :--- |
| `Button` | Variants (`primary`, `secondary`, `ghost`, `danger`), loading spinner state, icon slot |
| `Card` | Surface container with optional header, action slot, and footer |
| `Input` / `Select` / `Textarea` | Accessible form fields with label, error message, helper text, prefix/suffix |
| `MoneyInput` | Controlled decimal currency input converting cleanly to/from integer minor units |
| `Modal` / `Drawer` | Focus-trapped overlay dialogs with Escape-to-close |
| `Badge` | Status pills (`on_track`, `warning`, `exceeded`, `income`, `expense`) |
| `ProgressBar` | Animated threshold-aware bar (changes color at warning/exceeded thresholds) |
| `DataTable` | Sortable, paginated table with empty/loading states and responsive mobile card fallback |
| `StatCard` | KPI card with title, formatted monetary figure, delta badge, and sparkline slot |

### 3.2 Layout & Feedback (`src/components/layout/`, `src/components/feedback/`)
- `AppShell`: Collapsible sidebar navigation + sticky topbar (period selector, quick "+ Add Transaction" CTA, notification bell popover, user menu).
- `AuthLayout`: Centered split/card layout for Login and Register views.
- `ErrorBoundary`: Catches render errors gracefully with a recovery reload action.
- `ToastProvider`: Non-blocking feedback notifications for mutations and network errors.
- `Skeleton` & `EmptyState`: Purposeful loading placeholders and actionable zero-data prompts (e.g., *"No budgets set for December — Copy from last month or Create Budget"*).

### 3.3 Reusable Chart Components (`src/components/charts/`)
All Recharts components accept normalized props, handle empty datasets, support responsive containers, and use custom formatted tooltips:
- `CashflowBarChart`: Grouped/stacked Income vs Expense bars + Net Cashflow line over N months.
- `CategoryDonutChart`: Expense or Income distribution by category with interactive legend & center total.
- `SpendingPaceAreaChart`: Cumulative daily spending vs ideal linear budget pace line.
- `SavingsProgressChart`: Horizontal/radial comparison across active savings goals.

## 4. Axios & Authentication Client Architecture (`src/services/`)

```text
src/services/
├── apiClient.js            # Axios instance + silent refresh queue
├── authService.js
├── transactionService.js
├── categoryService.js
├── budgetService.js
├── goalService.js
├── analyticsService.js
├── notificationService.js
└── aiService.js
```

### Silent Token Refresh Queue (`apiClient.js`)
1. `accessToken` is kept in an in-memory module store (never `localStorage`).
2. Request interceptor attaches `Authorization: Bearer <accessToken>` if present.
3. Response interceptor catches `401`:
   - If not already refreshing, calls `POST /auth/refresh` (with `withCredentials: true` so the `HttpOnly` cookie is sent).
   - Concurrent `401` requests wait on a shared promise queue and replay once the new `accessToken` arrives.
   - If `/auth/refresh` fails, clears auth state and redirects to `/login`.

## 5. Feature Modules & Routing

| Route | Feature Module | Key Capabilities |
| :--- | :--- | :--- |
| `/` | `features/landing` | Public SaaS landing page, value proposition, feature overview, theme toggle, CTAs |
| `/login`, `/register` | `features/auth` | Account creation, login, accessible inline validation |
| `/dashboard` | `features/dashboard` | Balance/Income/Expense/Savings KPIs, Income vs Expense & Category charts, Recent transactions, Budget & Goal progress, AI Insight panel |
| `/transactions` | `features/transactions` | Search, multi-filter, sort, pagination, create/edit/delete modal, CSV export |
| `/budgets` | `features/budgets` | Period selector, category budget cards, utilization bars, copy previous month |
| `/goals` | `features/goals` | Goal cards, contribution modal, milestone progress, projected monthly target |
| `/analytics` | `features/analytics` | Multi-month trends, category breakdown, daily spending pace, savings rate insights |
| `/assistant` | `features/ai-assistant` | Thread sidebar, prompt suggestions, contextual AI chat, clear financial disclaimer |
| `/notifications` | `features/notifications` | Filterable alert center, mark read/unread, mark all read, dismiss |
| `/settings` | `features/settings` | Profile, currency/timezone/month-start-day, category manager, theme & security |
