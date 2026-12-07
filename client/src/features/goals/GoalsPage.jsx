import { useCallback, useEffect, useState } from 'react';
import { Plus, Target } from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input, Select, MoneyInput } from '../../components/ui/Input';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/Skeleton';
import { Modal } from '../../components/ui/Modal';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { GoalCard, GoalContributionModal, GoalHistoryModal } from '../../components/goals/GoalCard';
import { goalService } from '../../services/financeService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { decimalToMinorUnits, getCurrencyDecimals } from '../../utils/formatters';

export function GoalsPage() {
  const { currency, isAuthenticated } = useAuth();
  const { addToast } = useToast();

  const [goals, setGoals] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [form, setForm] = useState({ name: '', target: '', targetDate: '', priority: 'medium' });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [contributingGoal, setContributingGoal] = useState(null);
  const [contributing, setContributing] = useState(false);

  const [historyGoal, setHistoryGoal] = useState(null);
  const [historyItems, setHistoryItems] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const [deletingGoal, setDeletingGoal] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadGoals = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    try {
      const list = await goalService.list(
        statusFilter !== 'all' ? { status: statusFilter } : {}
      );
      setGoals(list);
    } catch (err) {
      if (!err?.isNetworkError) {
        setError(err?.message || 'Unable to load savings goals.');
      }
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, statusFilter]);

  useEffect(() => {
    loadGoals();
  }, [loadGoals]);

  function openCreate() {
    setEditingGoal(null);
    setForm({ name: '', target: '', targetDate: '', priority: 'medium' });
    setErrors({});
    setModalOpen(true);
  }

  function openEdit(goal) {
    setEditingGoal(goal);
    const decimals = getCurrencyDecimals(currency);
    setForm({
      name: goal.name || '',
      target: (goal.targetAmountMinor / 10 ** decimals).toFixed(decimals),
      targetDate: goal.targetDate ? new Date(goal.targetDate).toISOString().slice(0, 10) : '',
      priority: goal.priority || 'medium',
    });
    setErrors({});
    setModalOpen(true);
  }

  async function openHistory(goal) {
    setHistoryGoal(goal);
    setLoadingHistory(true);
    try {
      const items = await goalService.listContributions(goal._id || goal.id);
      setHistoryItems(items);
    } catch (err) {
      setHistoryItems([]);
      if (!err?.isNetworkError) {
        addToast({ variant: 'error', title: 'Could not load history', description: err?.message });
      }
    } finally {
      setLoadingHistory(false);
    }
  }

  async function handleDeleteHistoryEntry(entry) {
    if (!historyGoal) return;
    try {
      await goalService.deleteContribution(historyGoal._id || historyGoal.id, entry._id || entry.id);
      setHistoryItems((prev) => prev.filter((i) => (i._id || i.id) !== (entry._id || entry.id)));
      addToast({ variant: 'success', title: 'History entry reversed' });
      loadGoals();
    } catch (err) {
      addToast({ variant: 'error', title: 'Reversal failed', description: err?.message });
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    const next = {};
    if (!form.name.trim()) next.name = 'Goal name is required.';
    const targetAmountMinor = decimalToMinorUnits(form.target, currency);
    if (!targetAmountMinor || targetAmountMinor <= 0) next.target = 'Enter a positive target amount.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        targetAmountMinor,
        targetDate: form.targetDate ? new Date(form.targetDate).toISOString() : undefined,
        priority: form.priority,
      };
      if (editingGoal) {
        await goalService.update(editingGoal._id || editingGoal.id, payload);
        addToast({ variant: 'success', title: 'Savings goal updated' });
      } else {
        await goalService.create(payload);
        addToast({ variant: 'success', title: 'Savings goal created' });
      }
      setModalOpen(false);
      loadGoals();
    } catch (err) {
      addToast({ variant: 'error', title: 'Save failed', description: err?.message });
    } finally {
      setSaving(false);
    }
  }

  async function handleContribute(payload) {
    if (!contributingGoal) return;
    setContributing(true);
    try {
      await goalService.contribute(contributingGoal._id || contributingGoal.id, payload);
      addToast({
        variant: 'success',
        title: payload.type === 'withdrawal' ? 'Withdrawal recorded' : 'Contribution recorded',
      });
      setContributingGoal(null);
      loadGoals();
    } catch (err) {
      addToast({ variant: 'error', title: 'Operation failed', description: err?.message });
    } finally {
      setContributing(false);
    }
  }

  async function handleDelete() {
    if (!deletingGoal) return;
    setDeleting(true);
    try {
      await goalService.remove(deletingGoal._id || deletingGoal.id);
      addToast({ variant: 'success', title: 'Savings goal deleted' });
      setDeletingGoal(null);
      loadGoals();
    } catch (err) {
      addToast({ variant: 'error', title: 'Delete failed', description: err?.message });
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Savings Goals"
        description="Track dedicated savings milestones, contributions, withdrawals, and target dates."
        actions={
          <>
            <div className="w-40">
              <Select
                aria-label="Filter goals by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'All Goals' },
                  { value: 'active', label: 'Active' },
                  { value: 'completed', label: 'Completed' },
                  { value: 'paused', label: 'Paused' },
                ]}
              />
            </div>
            <Button leftIcon={Plus} onClick={openCreate}>
              New Savings Goal
            </Button>
          </>
        }
      />

      {error ? (
        <ErrorState description={error} onRetry={loadGoals} />
      ) : loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-52 w-full" />
          ))}
        </div>
      ) : !goals.length ? (
        <Card>
          <CardContent className="pt-6">
            <EmptyState
              icon={Target}
              title="No savings goals created yet"
              description="Set a target amount and optional deadline for an emergency fund, travel, or major purchase."
              action={
                <Button size="sm" leftIcon={Plus} onClick={openCreate}>
                  Create Savings Goal
                </Button>
              }
            />
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {goals.map((goal) => (
            <GoalCard
              key={goal._id || goal.id}
              goal={goal}
              currency={currency}
              onContribute={setContributingGoal}
              onViewHistory={openHistory}
              onEdit={openEdit}
              onDelete={setDeletingGoal}
            />
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingGoal ? 'Edit Savings Goal' : 'Create Savings Goal'}
        description="Define your target amount and milestone priority."
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="mm-goal-form" loading={saving}>
              {editingGoal ? 'Save Changes' : 'Create Goal'}
            </Button>
          </>
        }
      >
        <form id="mm-goal-form" onSubmit={handleSave} noValidate className="space-y-4">
          <Input
            label="Goal Name"
            required
            placeholder="e.g., 6-Month Emergency Fund"
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            error={errors.name}
          />
          <MoneyInput
            label="Target Amount"
            currency={currency}
            required
            value={form.target}
            onChange={(val) => setForm((p) => ({ ...p, target: val }))}
            error={errors.target}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input
              label="Target Date (optional)"
              type="date"
              value={form.targetDate}
              onChange={(e) => setForm((p) => ({ ...p, targetDate: e.target.value }))}
            />
            <Select
              label="Priority"
              value={form.priority}
              onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))}
              options={[
                { value: 'high', label: 'High Priority' },
                { value: 'medium', label: 'Medium Priority' },
                { value: 'low', label: 'Low Priority' },
              ]}
            />
          </div>
        </form>
      </Modal>

      <GoalContributionModal
        open={Boolean(contributingGoal)}
        onClose={() => setContributingGoal(null)}
        goal={contributingGoal}
        currency={currency}
        submitting={contributing}
        onSubmit={handleContribute}
      />

      <GoalHistoryModal
        open={Boolean(historyGoal)}
        onClose={() => setHistoryGoal(null)}
        goal={historyGoal}
        items={historyItems}
        loading={loadingHistory}
        currency={currency}
        onDeleteEntry={handleDeleteHistoryEntry}
      />

      <ConfirmModal
        open={Boolean(deletingGoal)}
        onClose={() => setDeletingGoal(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Savings Goal"
        message={`Delete "${deletingGoal?.name}"? Existing ledger transactions remain intact.`}
        confirmLabel="Delete"
      />
    </div>
  );
}
