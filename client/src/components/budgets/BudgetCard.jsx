import { MoreVertical, Pencil, Trash2 } from 'lucide-react';
import { Card } from '../ui/Card';
import { Badge, ProgressBar } from '../ui/Badge';
import { Dropdown } from '../ui/Dropdown';
import { formatMoney } from '../../utils/formatters';

function getThresholdBadge(pct) {
  if (pct > 100) return { variant: 'danger', label: 'Above 100%' };
  if (pct >= 100) return { variant: 'danger', label: '100% Limit' };
  if (pct >= 90) return { variant: 'warning', label: '90% Alert' };
  if (pct >= 75) return { variant: 'warning', label: '75% Alert' };
  if (pct >= 50) return { variant: 'indigo', label: '50% Watch' };
  return { variant: 'success', label: 'On Track' };
}

export function BudgetCard({ budget, currency = 'USD', onEdit, onDelete }) {
  const pct = Math.round(budget.utilizationPct || 0);
  const threshold = budget.alertThresholdPct || 75;
  const remainingMinor = (budget.limitMinor || 0) - (budget.spentMinor || 0);
  const badge = getThresholdBadge(pct);

  return (
    <Card className="p-5" interactive>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: budget.categoryColor || 'var(--mm-primary)' }}
            />
            <h3 className="truncate text-sm font-semibold" style={{ color: 'var(--mm-text)' }}>
              {budget.categoryName}
            </h3>
          </div>
          <p className="mt-1 text-xs" style={{ color: 'var(--mm-muted)' }}>
            Thresholds: 50% • 75% • 90% • 100%
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Badge variant={badge.variant}>{badge.label}</Badge>
          <Dropdown
            trigger={
              <button
                type="button"
                aria-label={`Actions for ${budget.categoryName} budget`}
                className="rounded-lg p-1 hover:bg-[var(--mm-elevated)] cursor-pointer"
                style={{ color: 'var(--mm-muted)' }}
              >
                <MoreVertical className="h-4 w-4" />
              </button>
            }
            items={[
              { label: 'Edit Limit', icon: Pencil, onClick: () => onEdit?.(budget) },
              { divider: true },
              { label: 'Delete Budget', icon: Trash2, danger: true, onClick: () => onDelete?.(budget) },
            ]}
          />
        </div>
      </div>

      <div className="mt-4 space-y-2">
        <div className="flex items-baseline justify-between text-xs tabular-nums">
          <span className="font-semibold" style={{ color: 'var(--mm-text)' }}>
            {formatMoney(budget.spentMinor || 0, currency)} spent
          </span>
          <span style={{ color: 'var(--mm-muted)' }}>
            of {formatMoney(budget.limitMinor, currency)}
          </span>
        </div>
        <ProgressBar value={pct} warningThreshold={threshold} />
        <div className="flex items-center justify-between text-xs tabular-nums pt-1">
          <span style={{ color: remainingMinor < 0 ? 'var(--mm-danger)' : 'var(--mm-muted)' }}>
            {remainingMinor < 0
              ? `${formatMoney(Math.abs(remainingMinor), currency)} over cap`
              : `${formatMoney(remainingMinor, currency)} remaining`}
          </span>
          <span className="font-semibold" style={{ color: 'var(--mm-text)' }}>
            {pct}%
          </span>
        </div>
      </div>
    </Card>
  );
}
