import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ShieldCheck,
  Sparkles,
  BarChart3,
  Wallet,
  Target,
  BellRing,
  CheckCircle2,
} from 'lucide-react';
import { PublicHeader } from '../../components/layout/PublicLayout';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Logo } from '../../components/ui/ThemeToggle';

const FEATURES = [
  {
    icon: Wallet,
    title: 'Smart Budgeting',
    description:
      'Set monthly category caps with configurable warning thresholds so you spot overspending early.',
  },
  {
    icon: Target,
    title: 'Goal Milestones',
    description:
      'Track emergency funds and major purchases with automated progress milestones and monthly pace targets.',
  },
  {
    icon: BarChart3,
    title: 'Financial Analytics',
    description:
      'Interactive cashflow comparisons, category distributions, and daily spending velocity charts.',
  },
  {
    icon: Sparkles,
    title: 'AI Finance Assistant',
    description:
      'Provider-independent AI insights grounded strictly in your verified ledger—never guessing numbers.',
  },
  {
    icon: BellRing,
    title: 'Actionable Alerts',
    description:
      'Real-time notifications for budget thresholds, completed goals, and recurring bill reminders.',
  },
  {
    icon: ShieldCheck,
    title: 'Privacy-First Architecture',
    description:
      'User-isolated queries, bcrypt password hashing, rotating refresh tokens, and integer-precision accounting.',
  },
];

export function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col" style={{ backgroundColor: 'var(--mm-bg)' }}>
      <PublicHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="mx-auto max-w-7xl px-4 pt-16 pb-20 sm:px-6 lg:px-8 lg:pt-24">
          <div className="mx-auto max-w-3xl text-center">
            <Badge variant="success" className="mb-5">
              Personal Finance SaaS Platform
            </Badge>
            <h1
              className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl"
              style={{ color: 'var(--mm-text)' }}
            >
              Clarity over every dollar,{' '}
              <span style={{ color: 'var(--mm-primary)' }}>without the noise.</span>
            </h1>
            <p
              className="mx-auto mt-6 max-w-2xl text-base leading-7 sm:text-lg"
              style={{ color: 'var(--mm-text-secondary)' }}
            >
              MoneyMate unifies transaction ledgers, category budgets, savings goals, visual cashflow
              analytics, and an AI finance assistant inside a calm, precision-engineered workspace.
            </p>
            <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
              <Link to="/register">
                <Button size="lg" rightIcon={ArrowRight}>
                  Create Free Account
                </Button>
              </Link>
              <Link to="/dashboard">
                <Button variant="outline" size="lg">
                  Explore Workspace UI
                </Button>
              </Link>
            </div>
          </div>

          {/* Clean Interface Showcase Frame */}
          <div
            className="mx-auto mt-14 max-w-5xl rounded-2xl border p-4 sm:p-6"
            style={{
              backgroundColor: 'var(--mm-sidebar)',
              borderColor: 'var(--mm-border-strong)',
              boxShadow: 'var(--mm-shadow-lg)',
            }}
          >
            <div className="flex items-center justify-between border-b pb-4" style={{ borderColor: 'var(--mm-border)' }}>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-500/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/80" />
              </div>
              <span className="text-xs font-medium" style={{ color: 'var(--mm-muted)' }}>
                MoneyMate Workspace Preview
              </span>
              <Badge variant="indigo">Live Design System</Badge>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { label: 'Total Balance', hint: 'Net across periods', accent: 'var(--mm-primary)' },
                { label: 'Monthly Income', hint: 'Verified inflows', accent: 'var(--mm-success)' },
                { label: 'Monthly Expenses', hint: 'Categorized outflows', accent: 'var(--mm-secondary)' },
                { label: 'Savings Rate', hint: 'Net cashflow ratio', accent: 'var(--mm-primary)' },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl border p-4"
                  style={{ backgroundColor: 'var(--mm-card)', borderColor: 'var(--mm-border)' }}
                >
                  <p className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--mm-muted)' }}>
                    {item.label}
                  </p>
                  <div className="mt-3 h-6 w-28 rounded-md" style={{ backgroundColor: 'var(--mm-elevated)' }} />
                  <p className="mt-2.5 text-xs font-medium" style={{ color: item.accent }}>
                    {item.hint}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section
          id="features"
          className="border-t py-20"
          style={{ borderColor: 'var(--mm-border)', backgroundColor: 'var(--mm-sidebar)' }}
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--mm-primary)' }}>
                Platform Capabilities
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold" style={{ color: 'var(--mm-text)' }}>
                Built for everyday clarity and long-term discipline
              </h2>
              <p className="mt-3 text-sm leading-6" style={{ color: 'var(--mm-muted)' }}>
                Every workflow is designed for speed, exact numeric accuracy, and distraction-free review.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map(({ icon: Icon, title, description }) => (
                <Card key={title} className="p-6" interactive>
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-xl"
                    style={{ backgroundColor: 'var(--mm-primary-soft)', color: 'var(--mm-primary)' }}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold" style={{ color: 'var(--mm-text)' }}>
                    {title}
                  </h3>
                  <p className="mt-2 text-sm leading-6" style={{ color: 'var(--mm-muted)' }}>
                    {description}
                  </p>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Analytics & Security */}
        <section id="analytics" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div id="security" className="grid grid-cols-1 gap-8 lg:grid-cols-2">
            <Card className="p-7">
              <Badge variant="indigo">Analytics Engine</Badge>
              <h3 className="mt-3 font-display text-2xl font-bold" style={{ color: 'var(--mm-text)' }}>
                Exact minor-unit math behind every chart
              </h3>
              <p className="mt-3 text-sm leading-6" style={{ color: 'var(--mm-muted)' }}>
                All balances, category breakdowns, and spending pace projections are calculated in integer minor
                units on the server so reports never drift due to floating-point rounding.
              </p>
              <ul className="mt-5 space-y-2.5 text-sm" style={{ color: 'var(--mm-text-secondary)' }}>
                {[
                  'Custom billing cycle start day (1–28) & timezone alignment',
                  'Multi-month cashflow & savings rate comparisons',
                  'Formula-injection-safe CSV ledger exports',
                ].map((line) => (
                  <li key={line} className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: 'var(--mm-primary)' }} />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </Card>

            <Card className="p-7">
              <Badge variant="success">Security & AI Guardrails</Badge>
              <h3 className="mt-3 font-display text-2xl font-bold" style={{ color: 'var(--mm-text)' }}>
                Your financial data stays strictly yours
              </h3>
              <p className="mt-3 text-sm leading-6" style={{ color: 'var(--mm-muted)' }}>
                MoneyMate isolates every query by authenticated owner ID, keeps API keys strictly on the backend,
                and passes only pre-aggregated, PII-minimized summaries to your configured LLM provider.
              </p>
              <ul className="mt-5 space-y-2.5 text-sm" style={{ color: 'var(--mm-text-secondary)' }}>
                {[
                  'In-memory JWT access tokens + HttpOnly rotating refresh cookies',
                  'Provider-independent AI adapter (OpenAI, Anthropic, Gemini, Ollama)',
                  'Strict rate limiting, input validation, and audit-safe error handling',
                ].map((line) => (
                  <li key={line} className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0" style={{ color: 'var(--mm-primary)' }} />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </section>
      </main>

      <footer className="border-t py-8" style={{ borderColor: 'var(--mm-border)' }}>
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 lg:px-8">
          <Logo />
          <p className="text-xs" style={{ color: 'var(--mm-muted)' }}>
            MoneyMate Personal Finance Platform. Designed for clarity, security, and usability.
          </p>
        </div>
      </footer>
    </div>
  );
}
