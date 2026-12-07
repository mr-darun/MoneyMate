import { memo } from 'react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from 'recharts';
import { PieChart as PieIcon } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../ui/Card';
import { Skeleton, EmptyState, ErrorState } from '../ui/Skeleton';
import { formatMoney } from '../../utils/formatters';

const DEFAULT_PALETTE = ['#10B981', '#6366F1', '#F59E0B', '#0EA5E9', '#EC4899', '#8B5CF6'];

function CategoryTooltip({ active, payload, currency }) {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div
      className="rounded-xl border px-3 py-2 text-xs shadow-lg"
      style={{
        backgroundColor: 'var(--mm-card)',
        borderColor: 'var(--mm-border-strong)',
        color: 'var(--mm-text)',
      }}
    >
      <p className="font-semibold">{item.name}</p>
      <p className="mt-0.5 tabular-nums" style={{ color: 'var(--mm-muted)' }}>
        {formatMoney(item.amountMinor, currency)} ({item.sharePct}%)
      </p>
    </div>
  );
}

export const ExpenseCategoryChart = memo(function ExpenseCategoryChart({
  data = [],
  currency = 'USD',
  loading = false,
  error = null,
  onRetry,
  title = 'Expense Breakdown',
  description = 'Spending distribution across categories',
}) {
  const totalMinor = data.reduce((acc, item) => acc + (item.amountMinor || 0), 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {error ? (
          <ErrorState description={error} onRetry={onRetry} />
        ) : loading ? (
          <Skeleton className="h-72 w-full" />
        ) : !data.length ? (
          <EmptyState
            icon={PieIcon}
            title="No expense categories recorded"
            description="Categorized expenses for the selected period will appear here."
            className="h-72"
          />
        ) : (
          <div className="flex flex-col gap-4">
            <div className="relative h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data}
                    dataKey="amountMinor"
                    nameKey="name"
                    innerRadius={56}
                    outerRadius={82}
                    paddingAngle={3}
                    stroke="none"
                  >
                    {data.map((entry, idx) => (
                      <Cell
                        key={entry.id || entry.name}
                        fill={entry.color || DEFAULT_PALETTE[idx % DEFAULT_PALETTE.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip content={<CategoryTooltip currency={currency} />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[11px] font-medium" style={{ color: 'var(--mm-muted)' }}>
                  Total Spent
                </span>
                <span className="text-sm font-bold tabular-nums" style={{ color: 'var(--mm-text)' }}>
                  {formatMoney(totalMinor, currency, { compact: true })}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              {data.slice(0, 5).map((item, idx) => (
                <div key={item.id || item.name} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{
                        backgroundColor: item.color || DEFAULT_PALETTE[idx % DEFAULT_PALETTE.length],
                      }}
                    />
                    <span className="truncate font-medium" style={{ color: 'var(--mm-text-secondary)' }}>
                      {item.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 tabular-nums">
                    <span className="font-semibold" style={{ color: 'var(--mm-text)' }}>
                      {formatMoney(item.amountMinor, currency)}
                    </span>
                    <span style={{ color: 'var(--mm-muted)' }}>{item.sharePct}%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
});
