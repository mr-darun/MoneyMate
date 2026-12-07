import { useEffect, useState } from 'react';
import { MoreVertical, PlusCircle, History, Pencil, Trash2, Calendar, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { Card } from '../ui/Card';
import { Badge, ProgressBar } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Dropdown } from '../ui/Dropdown';
import { Modal } from '../ui/Modal';
import { Input, MoneyInput } from '../ui/Input';
import { EmptyState, Skeleton } from '../ui/Skeleton';
import { formatMoney, formatShortDate, decimalToMinorUnits } from '../../utils/formatters';

export function GoalCard({ goal, currency = 'USD', onContribute, onViewHistory, onEdit, onDelete }) {
  const pct = goal.targetAmountMinor
    ? Math.min(100, Math.round(((goal.currentAmountMinor || 0) / goal.targetAmountMinor) * 100))
    : 0;
  const remainingMinor = Math.max(0, (goal.targetAmountMinor || 0) - (goal.currentAmountMinor || 0));
  const priorityVariant =
    goal.priority === 'high' ? 'danger' : goal.priority === 'low' ? 'neutral' : 'indigo';

  return (
    <Card className="p-5 flex flex-col justify-between" interactive>
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate text-base font-semibold" style={{ color: 'var(--mm-text)' }}>
              {goal.name}
            </h3>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <Badge variant={goal.status === 'completed' ? 'success' : priorityVariant}>
                {goal.status === 'completed' ? 'Completed' : `${goal.priority || 'medium'} priority`}
              </Badge>
              {goal.targetDate ? (
                <span className="inline-flex items-center gap-1 text-xs" style={{ color: 'var(--mm-muted)' }}>
                  <Calendar className="h-3 w-3" />
                  {formatShortDate(goal.targetDate)}
                </span>
              ) : null}
            </div>
          </div>

          <Dropdown
            trigger={
              <button
                type="button"
                aria-label={`Actions for ${goal.name}`}
                className="rounded-lg p-1 hover:bg-[var(--mm-elevated)] cursor-pointer"
                style={{ color: 'var(--mm-muted)' }}
              >
                <MoreVertical className="h-4 w-4" />
              </button>
            }
            items={[
              { label: 'Contribute / Withdraw', icon: PlusCircle, onClick: () => onContribute?.(goal) },
              { label: 'View History', icon: History, onClick: () => onViewHistory?.(goal) },
              { label: 'Edit Goal', icon: Pencil, onClick: () => onEdit?.(goal) },
              { divider: true },
              { label: 'Delete Goal', icon: Trash2, danger: true, onClick: () => onDelete?.(goal) },
            ]}
          />
        </div>

        <div className="mt-5 space-y-2">
          <div className="flex items-baseline justify-between text-xs tabular-nums">
            <span className="text-sm font-bold" style={{ color: 'var(--mm-text)' }}>
              {formatMoney(goal.currentAmountMinor || 0, currency)}
            </span>
            <span style={{ color: 'var(--mm-muted)' }}>
              Target: {formatMoney(goal.targetAmountMinor, currency)}
            </span>
          </div>
          <ProgressBar value={pct} warningThreshold={101} />
          <div className="flex items-center justify-between text-xs tabular-nums">
            <span style={{ color: 'var(--mm-muted)' }}>
              {remainingMinor === 0
                ? 'Target reached'
                : `${formatMoney(remainingMinor, currency)} to go`}
            </span>
            <span className="font-semibold" style={{ color: 'var(--mm-primary)' }}>
              {pct}%
            </span>
          </div>
        </div>
      </div>

      <div className="mt-4 flex gap-2 pt-3 border-t" style={{ borderColor: 'var(--mm-border)' }}>
        <Button
          variant="outline"
          size="sm"
          leftIcon={PlusCircle}
          className="flex-1"
          onClick={() => onContribute?.(goal)}
        >
          Adjust Funds
        </Button>
        <Button
          variant="ghost"
          size="sm"
          leftIcon={History}
          onClick={() => onViewHistory?.(goal)}
        >
          History
        </Button>
      </div>
    </Card>
  );
}

export function GoalContributionModal({
  open,
  onClose,
  goal,
  currency = 'USD',
  submitting = false,
  onSubmit,
}) {
  const [entryType, setEntryType] = useState('contribution');
  const [amount, setAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [createTransaction, setCreateTransaction] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setEntryType('contribution');
      setAmount('');
      setNotes('');
      setError('');
    }
  }, [open]);

  function handleSubmit(e) {
    e.preventDefault();
    const amountMinor = decimalToMinorUnits(amount, currency);
    if (!amountMinor || amountMinor <= 0) {
      setError('Enter a positive amount.');
      return;
    }
    if (entryType === 'withdrawal' && goal && amountMinor > (goal.currentAmountMinor || 0)) {
      setError('Withdrawal exceeds saved goal balance.');
      return;
    }
    setError('');
    onSubmit?.({
      type: entryType,
      amountMinor,
      notes: notes.trim() || undefined,
      createTransaction,
      occurredAt: new Date().toISOString(),
    });
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={goal ? `Adjust Funds: ${goal.name}` : 'Adjust Goal Funds'}
      description="Allocations record as internal transfers so they never double-count as expenses."
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="mm-goal-contrib-form" loading={submitting}>
            {entryType === 'withdrawal' ? 'Withdraw Funds' : 'Add Contribution'}
          </Button>
        </>
      }
    >
      <form id="mm-goal-contrib-form" onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="grid grid-cols-2 gap-2 rounded-xl p-1" style={{ backgroundColor: 'var(--mm-bg)' }}>
          {[
            { id: 'contribution', label: 'Contribution' },
            { id: 'withdrawal', label: 'Withdrawal' },
          ].map((opt) => {
            const active = entryType === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setEntryType(opt.id);
                  setError('');
                }}
                className="h-9 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--mm-card)' : 'transparent',
                  color: active ? 'var(--mm-primary)' : 'var(--mm-muted)',
                  boxShadow: active ? 'var(--mm-shadow-sm)' : 'none',
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <MoneyInput
          label={entryType === 'withdrawal' ? 'Withdrawal Amount' : 'Contribution Amount'}
          currency={currency}
          required
          value={amount}
          onChange={setAmount}
          error={error}
        />
        <Input
          label="Note (optional)"
          placeholder="e.g., Monthly savings transfer"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
        <label className="flex items-center gap-2.5 text-xs cursor-pointer" style={{ color: 'var(--mm-text-secondary)' }}>
          <input
            type="checkbox"
            checked={createTransaction}
            onChange={(e) => setCreateTransaction(e.target.checked)}
            className="h-4 w-4 rounded accent-[var(--mm-primary)]"
          />
          Record a linked transfer entry in the transaction ledger
        </label>
      </form>
    </Modal>
  );
}

export function GoalHistoryModal({
  open,
  onClose,
  goal,
  items = [],
  loading = false,
  currency = 'USD',
  onDeleteEntry,
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={goal ? `History: ${goal.name}` : 'Contribution History'}
      description="All recorded contributions and withdrawals for this goal."
    >
      {loading ? (
        <div className="space-y-2.5">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </div>
      ) : !items.length ? (
        <EmptyState
          icon={History}
          title="No contributions or withdrawals yet"
          description="Use Adjust Funds to add savings or record a withdrawal."
        />
      ) : (
        <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
          {items.map((item) => {
            const isWithdrawal = item.type === 'withdrawal';
            return (
              <li
                key={item._id || item.id}
                className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5"
                style={{ borderColor: 'var(--mm-border)' }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg"
                    style={{
                      backgroundColor: isWithdrawal ? 'var(--mm-warning-soft)' : 'var(--mm-success-soft)',
                      color: isWithdrawal ? 'var(--mm-warning)' : 'var(--mm-success)',
                    }}
                  >
                    {isWithdrawal ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownLeft className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold capitalize" style={{ color: 'var(--mm-text)' }}>
                      {item.type || 'contribution'}
                    </p>
                    <p className="truncate text-[11px]" style={{ color: 'var(--mm-muted)' }}>
                      {formatShortDate(item.occurredAt)}
                      {item.notes ? ` • ${item.notes}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className="text-xs font-bold tabular-nums"
                    style={{ color: isWithdrawal ? 'var(--mm-warning)' : 'var(--mm-success)' }}
                  >
                    {isWithdrawal ? '-' : '+'}
                    {formatMoney(item.amountMinor, currency)}
                  </span>
                  {onDeleteEntry ? (
                    <button
                      type="button"
                      aria-label="Delete history entry"
                      onClick={() => onDeleteEntry(item)}
                      className="rounded p-1 hover:bg-[var(--mm-elevated)] cursor-pointer"
                      style={{ color: 'var(--mm-muted)' }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Modal>
  );
}
