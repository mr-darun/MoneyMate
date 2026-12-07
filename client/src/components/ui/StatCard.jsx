import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { Card } from './Card';
import { Skeleton } from './Skeleton';
import { formatMoney } from '../../utils/formatters';

export function StatCard({
  title,
  amountMinor,
  currency = 'USD',
  deltaPct = null,
  deltaLabel = 'vs last month',
  icon: Icon,
  accent = 'primary',
  loading = false,
  subtitle,
}) {
  const accentColors = {
    primary: { bg: 'var(--mm-primary-soft)', fg: 'var(--mm-primary)' },
    secondary: { bg: 'var(--mm-secondary-soft)', fg: 'var(--mm-secondary)' },
    danger: { bg: 'var(--mm-danger-soft)', fg: 'var(--mm-danger)' },
    warning: { bg: 'var(--mm-warning-soft)', fg: 'var(--mm-warning)' },
  };
  const palette = accentColors[accent] || accentColors.primary;

  if (loading) {
    return (
      <Card className="p-5">
        <div className="flex items-center justify-between">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-9 w-9 rounded-xl" />
        </div>
        <Skeleton className="mt-4 h-8 w-36" />
        <Skeleton className="mt-3 h-3.5 w-28" />
      </Card>
    );
  }

  const hasValue = amountMinor !== null && amountMinor !== undefined;
  const isPositive = deltaPct > 0;
  const isNegative = deltaPct < 0;

  return (
    <Card className="p-5" interactive>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--mm-muted)' }}>
            {title}
          </p>
          <p
            className="mt-2.5 text-2xl font-bold tracking-tight tabular-nums sm:text-[26px]"
            style={{ color: 'var(--mm-text)' }}
          >
            {hasValue ? formatMoney(amountMinor, currency) : '—'}
          </p>
        </div>
        {Icon ? (
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: palette.bg, color: palette.fg }}
          >
            <Icon className="h-5 w-5" />
          </div>
        ) : null}
      </div>

      <div className="mt-3 flex items-center gap-2 text-xs">
        {deltaPct !== null && deltaPct !== undefined ? (
          <span
            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold tabular-nums"
            style={{
              backgroundColor: isPositive
                ? 'var(--mm-success-soft)'
                : isNegative
                ? 'var(--mm-danger-soft)'
                : 'var(--mm-elevated)',
              color: isPositive
                ? 'var(--mm-success)'
                : isNegative
                ? 'var(--mm-danger)'
                : 'var(--mm-muted)',
            }}
          >
            {isPositive ? (
              <TrendingUp className="h-3 w-3" />
            ) : isNegative ? (
              <TrendingDown className="h-3 w-3" />
            ) : (
              <Minus className="h-3 w-3" />
            )}
            {deltaPct > 0 ? `+${deltaPct}%` : `${deltaPct}%`}
          </span>
        ) : null}
        <span style={{ color: 'var(--mm-muted)' }}>
          {subtitle || (hasValue ? deltaLabel : 'Connect data to track')}
        </span>
      </div>
    </Card>
  );
}
