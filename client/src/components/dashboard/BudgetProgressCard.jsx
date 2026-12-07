import { Link } from 'react-router-dom';
import { ArrowRight, Wallet } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../ui/Card';
import { Badge, ProgressBar } from '../ui/Badge';
import { Skeleton, EmptyState, ErrorState } from '../ui/Skeleton';
import { formatMoney } from '../../utils/formatters';

export function BudgetProgressCard({
  budgets = [],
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
            to="/budgets"
            className="inline-flex items-center gap-1 text-xs font-semibold hover:opacity-80"
            style={{ color: 'var(--mm-primary)' }}
          >
            Manage <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      >
        <CardTitle>Budget Progress</CardTitle>
        <CardDescription>Monthly category caps and alert thresholds</CardDescription>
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
        ) : !budgets.length ? (
          <EmptyState
            icon={Wallet}
            title="No budgets configured"
            description="Create monthly category limits to get early warnings before overspending."
            action={
              <Link
                to="/budgets"
                className="text-xs font-semibold hover:underline"
                style={{ color: 'var(--mm-primary)' }}
              >
                Create a Budget
              </Link>
            }
          />
        ) : (
          <div className="space-y-4">
            {budgets.slice(0, 4).map((b) => {
              const pct = Math.round(b.utilizationPct || 0);
              const badgeVariant =
                pct >= 100 ? 'danger' : pct >= (b.alertThresholdPct || 80) ? 'warning' : 'success';
              return (
                <div key={b.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold" style={{ color: 'var(--mm-text)' }}>
                      {b.categoryName}
                    </span>
                    <div className="flex items-center gap-2 tabular-nums">
                      <span style={{ color: 'var(--mm-muted)' }}>
                        {formatMoney(b.spentMinor, currency)} / {formatMoney(b.limitMinor, currency)}
                      </span>
                      <Badge variant={badgeVariant}>{pct}%</Badge>
                    </div>
                  </div>
                  <ProgressBar value={pct} warningThreshold={b.alertThresholdPct || 80} />
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
