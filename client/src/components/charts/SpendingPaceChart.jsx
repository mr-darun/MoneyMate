import { memo } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Activity } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../ui/Card';
import { Skeleton, EmptyState, ErrorState } from '../ui/Skeleton';
import { formatMoney } from '../../utils/formatters';

function PaceTooltip({ active, payload, label, currency }) {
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
      <p className="mb-1 font-semibold">Day {label}</p>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="flex items-center justify-between gap-4">
          <span style={{ color: 'var(--mm-muted)' }}>{entry.name}</span>
          <span className="font-semibold tabular-nums">{formatMoney(entry.value, currency)}</span>
        </div>
      ))}
    </div>
  );
}

export const SpendingPaceChart = memo(function SpendingPaceChart({
  data = [],
  currency = 'USD',
  loading = false,
  error = null,
  onRetry,
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Monthly Spending Pace</CardTitle>
        <CardDescription>Cumulative spend vs linear budget guideline</CardDescription>
      </CardHeader>
      <CardContent>
        {error ? (
          <ErrorState description={error} onRetry={onRetry} />
        ) : loading ? (
          <Skeleton className="h-64 w-full" />
        ) : !data.length ? (
          <EmptyState
            icon={Activity}
            title="Spending pace unavailable"
            description="Set a monthly budget and add expenses to monitor your daily spending velocity."
            className="h-64"
          />
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid stroke="var(--mm-border)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="day" tick={{ fill: 'var(--mm-muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis
                  tick={{ fill: 'var(--mm-muted)', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(val) => formatMoney(val, currency, { compact: true })}
                />
                <Tooltip content={<PaceTooltip currency={currency} />} />
                <Area
                  type="monotone"
                  dataKey="actualMinor"
                  name="Actual Spend"
                  stroke="#10B981"
                  fill="rgba(16, 185, 129, 0.16)"
                  strokeWidth={2}
                />
                <Line
                  type="monotone"
                  dataKey="idealMinor"
                  name="Target Pace"
                  stroke="#6366F1"
                  strokeDasharray="5 5"
                  strokeWidth={2}
                  dot={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
});
