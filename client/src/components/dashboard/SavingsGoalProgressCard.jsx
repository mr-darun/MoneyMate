import { Link } from 'react-router-dom';
import { ArrowRight, Target } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../ui/Card';
import { ProgressBar } from '../ui/Badge';
import { Skeleton, EmptyState, ErrorState } from '../ui/Skeleton';
import { formatMoney, formatShortDate } from '../../utils/formatters';

export function SavingsGoalProgressCard({
  goals = [],
  currency = 'USD',
  loading = false,
  error = null,
  onRetry,
}) {
  return (
    <Card>
      <CardHeader
        action={
          <Link
            to="/goals"
            className="inline-flex items-center gap-1 text-xs font-semibold hover:opacity-80"
            style={{ color: 'var(--mm-primary)' }}
          >
            All goals <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      >
        <CardTitle>Savings Goals</CardTitle>
        <CardDescription>Milestone progress toward key targets</CardDescription>
      </CardHeader>
      <CardContent>
        {error ? (
          <ErrorState description={error} onRetry={onRetry} />
        ) : loading ? (
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-14 w-full" />
            ))}
          </div>
        ) : !goals.length ? (
          <EmptyState
            icon={Target}
            title="No savings goals yet"
            description="Define an emergency fund or milestone target and track every contribution."
            action={
              <Link
                to="/goals"
                className="text-xs font-semibold hover:underline"
                style={{ color: 'var(--mm-primary)' }}
              >
                Create Savings Goal
              </Link>
            }
          />
        ) : (
          <div className="space-y-4">
            {goals.slice(0, 4).map((goal) => {
              const pct = goal.targetAmountMinor
                ? Math.min(100, Math.round((goal.currentAmountMinor / goal.targetAmountMinor) * 100))
                : 0;
              return (
                <div key={goal.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-semibold" style={{ color: 'var(--mm-text)' }}>
                        {goal.name}
                      </p>
                      {goal.targetDate ? (
                        <p className="text-[11px]" style={{ color: 'var(--mm-muted)' }}>
                          Target: {formatShortDate(goal.targetDate)}
                        </p>
                      ) : null}
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <span className="font-semibold" style={{ color: 'var(--mm-text)' }}>
                        {formatMoney(goal.currentAmountMinor, currency)}
                      </span>
                      <span style={{ color: 'var(--mm-muted)' }}>
                        {' '}
                        / {formatMoney(goal.targetAmountMinor, currency)}
                      </span>
                    </div>
                  </div>
                  <ProgressBar value={pct} warningThreshold={101} />
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
