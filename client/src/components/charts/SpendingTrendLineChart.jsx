import { memo } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { TrendingUp } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../ui/Card';
import { Skeleton, EmptyState, ErrorState } from '../ui/Skeleton';
import { formatMoney } from '../../utils/formatters';

function TrendTooltip({ active, payload, label, currency }) {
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
              {entry.dataKey === 'savingsRatePct'
                ? `${entry.value}%`
                : formatMoney(entry.value, currency)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export const SpendingTrendLineChart = memo(function SpendingTrendLineChart({
  data = [],
  currency = 'USD',
  loading = false,
  error = null,
  onRetry,
}) {
  const hasValues = data.some((d) => d.incomeMinor > 0 || d.expenseMinor > 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Monthly Spending &amp; Savings Rate Trend</CardTitle>
        <CardDescription>Expense trajectory and savings efficiency over time</CardDescription>
      </CardHeader>
      <CardContent>
        {error ? (
          <ErrorState description={error} onRetry={onRetry} />
        ) : loading ? (
          <Skeleton className="h-72 w-full" />
        ) : !data.length || !hasValues ? (
          <EmptyState
            icon={TrendingUp}
            title="No trend data for selected range"
            description="Add transactions across months to track spending trends and savings rate changes."
            className="h-72"
          />
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                <CartesianGrid stroke="var(--mm-border)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: 'var(--mm-muted)', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="money"
                  tick={{ fill: 'var(--mm-muted)', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(val) => formatMoney(val, currency, { compact: true })}
                />
                <YAxis
                  yAxisId="pct"
                  orientation="right"
                  domain={[0, 100]}
                  tick={{ fill: 'var(--mm-muted)', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(val) => `${val}%`}
                />
                <Tooltip content={<TrendTooltip currency={currency} />} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line
                  yAxisId="money"
                  type="monotone"
                  dataKey="expenseMinor"
                  name="Expenses"
                  stroke="#6366F1"
                  strokeWidth={2.2}
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                />
                <Line
                  yAxisId="money"
                  type="monotone"
                  dataKey="netMinor"
                  name="Net Savings"
                  stroke="#10B981"
                  strokeWidth={2.2}
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                />
                <Line
                  yAxisId="pct"
                  type="monotone"
                  dataKey="savingsRatePct"
                  name="Savings Rate (%)"
                  stroke="#F59E0B"
                  strokeDasharray="4 4"
                  strokeWidth={2}
                  dot={{ r: 2.5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
});
