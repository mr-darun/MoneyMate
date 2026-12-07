import { Link } from 'react-router-dom';
import { ArrowRight, ArrowDownLeft, ArrowUpRight, Receipt } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../ui/Card';
import { Badge } from '../ui/Badge';
import { Skeleton, EmptyState, ErrorState } from '../ui/Skeleton';
import { formatMoney, formatShortDate } from '../../utils/formatters';

export function RecentTransactionsCard({
  transactions = [],
  currency = 'USD',
  loading = false,
  error = null,
  onRetry,
  onAddClick,
}) {
  return (
    <Card>
      <CardHeader
        action={
          <Link
            to="/transactions"
            className="inline-flex items-center gap-1 text-xs font-semibold hover:opacity-80"
            style={{ color: 'var(--mm-primary)' }}
          >
            View all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        }
      >
        <CardTitle>Recent Transactions</CardTitle>
        <CardDescription>Latest income and expense entries</CardDescription>
      </CardHeader>
      <CardContent>
        {error ? (
          <ErrorState description={error} onRetry={onRetry} />
        ) : loading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : !transactions.length ? (
          <EmptyState
            icon={Receipt}
            title="No transactions recorded"
            description="Add your first income or expense entry to populate your ledger."
            action={
              onAddClick ? (
                <button
                  type="button"
                  onClick={onAddClick}
                  className="text-xs font-semibold cursor-pointer hover:underline"
                  style={{ color: 'var(--mm-primary)' }}
                >
                  + Add Transaction
                </button>
              ) : null
            }
          />
        ) : (
          <ul className="divide-y" style={{ borderColor: 'var(--mm-border)' }}>
            {transactions.slice(0, 6).map((tx) => {
              const isIncome = tx.type === 'income';
              return (
                <li key={tx.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                      style={{
                        backgroundColor: isIncome ? 'var(--mm-success-soft)' : 'var(--mm-elevated)',
                        color: isIncome ? 'var(--mm-success)' : 'var(--mm-text-secondary)',
                      }}
                    >
                      {isIncome ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium" style={{ color: 'var(--mm-text)' }}>
                        {tx.title}
                      </p>
                      <div className="mt-0.5 flex items-center gap-2 text-xs" style={{ color: 'var(--mm-muted)' }}>
                        <span>{tx.categoryName}</span>
                        <span>•</span>
                        <span>{formatShortDate(tx.occurredAt)}</span>
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <p
                      className="text-sm font-semibold tabular-nums"
                      style={{ color: isIncome ? 'var(--mm-success)' : 'var(--mm-text)' }}
                    >
                      {isIncome ? '+' : '-'}
                      {formatMoney(tx.amountMinor, currency)}
                    </p>
                    <Badge variant={isIncome ? 'success' : 'neutral'} className="mt-1">
                      {tx.paymentMethodLabel || tx.type}
                    </Badge>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
