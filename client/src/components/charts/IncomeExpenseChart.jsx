import { memo } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../ui/Card';
import { Skeleton, EmptyState, ErrorState } from '../ui/Skeleton';
import { formatMoney } from '../../utils/formatters';

function CustomTooltip({ active, payload, label, currency }) {
  if (!active || !payload?.length) return null;
  return (
    <div
      className="rounded-xl border px-3.5 py-2.5 text-xs shadow-lg"
      style={{
        backgroundColor: 'var(--mm-card)',
        borderColor: 'var(--mm-border-strong)',
        color: 'var(--mm-text)',
      }}
    >
      <p className="mb-1.5 font-semibold">{label}</p>
      <div className="space-y-1">
        {payload.map((entry) => (
          <div key={entry.dataKey} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5" style={{ color: 'var(--mm-muted)' }}>
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: entry.color }} />
              {entry.name}
            </span>
            <span className="font-semibold tabular-nums">
              {formatMoney(entry.value, currency)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export const IncomeExpenseChart = memo(function IncomeExpenseChart({
  data = [],
  currency = 'USD',
  loading = false,
  error = null,
  onRetry,
  title = 'Income vs Expense',
  description = 'Monthly cashflow comparison and net savings trajectory',
}) {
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
            icon={BarChart3}
            title="No cashflow history yet"
            description="Record income and expense transactions to visualize your monthly cashflow trends."
            className="h-72"
          />
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid stroke="var(--mm-border)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: 'var(--mm-muted)', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: 'var(--mm-muted)', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(val) => formatMoney(val, currency, { compact: true })}
                />
                <Tooltip content={<CustomTooltip currency={currency} />} />
                <Bar dataKey="incomeMinor" name="Income" fill="#10B981" radius={[6, 6, 0, 0]} maxBarSize={28} />
                <Bar dataKey="expenseMinor" name="Expense" fill="#6366F1" radius={[6, 6, 0, 0]} maxBarSize={28} />
                <Line
                  type="monotone"
                  dataKey="netMinor"
                  name="Net Savings"
                  stroke="#F59E0B"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
});
