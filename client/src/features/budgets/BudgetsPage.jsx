import { useCallback, useEffect, useState } from 'react';
import { Plus, Copy, Wallet } from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Select, Input, MoneyInput } from '../../components/ui/Input';
import { EmptyState, ErrorState, Skeleton } from '../../components/ui/Skeleton';
import { Modal } from '../../components/ui/Modal';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { BudgetCard } from '../../components/budgets/BudgetCard';
import { budgetService } from '../../services/financeService';
import { categoryService } from '../../services/userService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  getCurrentPeriodKey,
  formatPeriodLabel,
  decimalToMinorUnits,
  formatMoney,
  getCurrencyDecimals,
} from '../../utils/formatters';

export function BudgetsPage() {
  const { currency, isAuthenticated } = useAuth();
  const { addToast } = useToast();
  const [periodKey, setPeriodKey] = useState(getCurrentPeriodKey());

  const [budgets, setBudgets] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState(null);
  const [form, setForm] = useState({ categoryId: '', limit: '', alertThresholdPct: '80' });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const [deletingBudget, setDeletingBudget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadBudgets = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    try {
      const [bList, catList] = await Promise.all([
        budgetService.list(periodKey),
        categoryService.list({ type: 'expense', includeArchived: false }),
      ]);
      setBudgets(bList);
      setCategories(catList);
    } catch (err) {
      if (!err?.isNetworkError) {
        setError(err?.message || 'Unable to load budgets.');
      }
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, periodKey]);

  useEffect(() => {
    loadBudgets();
  }, [loadBudgets]);

  function openCreate() {
    setEditingBudget(null);
    setForm({ categoryId: '', limit: '', alertThresholdPct: '80' });
    setErrors({});
    setModalOpen(true);
  }

  function openEdit(budget) {
    setEditingBudget(budget);
    const decimals = getCurrencyDecimals(currency);
    setForm({
      categoryId: budget.categoryId || '',
      limit: (budget.limitMinor / 10 ** decimals).toFixed(decimals),
      alertThresholdPct: String(budget.alertThresholdPct || 80),
    });
    setErrors({});
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    const next = {};
    if (!editingBudget && !form.categoryId) next.categoryId = 'Select an expense category.';
    const limitMinor = decimalToMinorUnits(form.limit, currency);
    if (!limitMinor || limitMinor <= 0) next.limit = 'Enter a valid monthly budget cap.';
    const pct = Number(form.alertThresholdPct);
    if (Number.isNaN(pct) || pct < 50 || pct > 100) next.alertThresholdPct = 'Threshold must be 50–100%.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSaving(true);
    try {
      if (editingBudget) {
        await budgetService.update(editingBudget._id || editingBudget.id, {
          limitMinor,
          alertThresholdPct: pct,
        });
        addToast({ variant: 'success', title: 'Budget updated' });
      } else {
        await budgetService.create({
          categoryId: form.categoryId,
          periodKey,
          limitMinor,
          alertThresholdPct: pct,
        });
        addToast({ variant: 'success', title: 'Budget created' });
      }
      setModalOpen(false);
      loadBudgets();
    } catch (err) {
      addToast({ variant: 'error', title: 'Could not save budget', description: err?.message });
    } finally {
      setSaving(false);
    }
  }

  async function handleCopyPrevious() {
    const [y, m] = periodKey.split('-').map(Number);
    const prevDate = new Date(y, m - 2, 1);
    const fromPeriodKey = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
    try {
      await budgetService.copyPrevious(fromPeriodKey, periodKey);
      addToast({ variant: 'success', title: 'Budgets copied from previous period' });
      loadBudgets();
    } catch (err) {
      addToast({ variant: 'error', title: 'Copy failed', description: err?.message });
    }
  }

  async function handleDelete() {
    if (!deletingBudget) return;
    setDeleting(true);
    try {
      await budgetService.remove(deletingBudget._id || deletingBudget.id);
      addToast({ variant: 'success', title: 'Budget deleted' });
      setDeletingBudget(null);
      loadBudgets();
    } catch (err) {
      addToast({ variant: 'error', title: 'Delete failed', description: err?.message });
    } finally {
      setDeleting(false);
    }
  }

  const totalBudgeted = budgets.reduce((s, b) => s + (b.limitMinor || 0), 0);
  const totalSpent = budgets.reduce((s, b) => s + (b.spentMinor || 0), 0);
  const totalRemaining = totalBudgeted - totalSpent;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Budgets"
        description={`Control category spending caps and alert thresholds for ${formatPeriodLabel(periodKey)}.`}
        actions={
          <>
            <div className="w-44">
              <Select
                aria-label="Budget period"
                value={periodKey}
                onChange={(e) => setPeriodKey(e.target.value)}
                options={[
                  { value: getCurrentPeriodKey(), label: formatPeriodLabel(getCurrentPeriodKey()) },
                  { value: '2026-11', label: 'November 2026' },
                ]}
              />
            </div>
            <Button variant="outline" leftIcon={Copy} onClick={handleCopyPrevious}>
              Copy Previous
            </Button>
            <Button leftIcon={Plus} onClick={openCreate}>
              Create Budget
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[
          { label: 'Total Budgeted', value: budgets.length ? formatMoney(totalBudgeted, currency) : '—' },
          { label: 'Total Spent', value: budgets.length ? formatMoney(totalSpent, currency) : '—' },
          {
            label: 'Remaining Allowance',
            value: budgets.length ? formatMoney(totalRemaining, currency) : '—',
          },
        ].map((item) => (
          <Card key={item.label} className="p-5">
            <p className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--mm-muted)' }}>
              {item.label}
            </p>
            <p className="mt-2 text-2xl font-bold tabular-nums" style={{ color: 'var(--mm-text)' }}>
              {item.value}
            </p>
          </Card>
        ))}
      </div>

      {error ? (
        <ErrorState description={error} onRetry={loadBudgets} />
      ) : loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, idx) => (
            <Skeleton key={idx} className="h-44 w-full" />
          ))}
        </div>
      ) : !budgets.length ? (
        <Card>
          <CardContent className="pt-6">
            <EmptyState
              icon={Wallet}
              title={`No budgets set for ${formatPeriodLabel(periodKey)}`}
              description="Create a monthly spending limit per expense category or clone your previous period's limits."
              action={
                <Button size="sm" leftIcon={Plus} onClick={openCreate}>
                  Create First Budget
                </Button>
              }
            />
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {budgets.map((budget) => (
            <BudgetCard
              key={budget._id || budget.id}
              budget={budget}
              currency={currency}
              onEdit={openEdit}
              onDelete={setDeletingBudget}
            />
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingBudget ? 'Edit Monthly Budget' : 'Create Monthly Budget'}
        description={`Set a spending cap for ${formatPeriodLabel(periodKey)}.`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form="mm-budget-form" loading={saving}>
              {editingBudget ? 'Save Changes' : 'Save Budget'}
            </Button>
          </>
        }
      >
        <form id="mm-budget-form" onSubmit={handleSave} noValidate className="space-y-4">
          {!editingBudget ? (
            <Select
              label="Expense Category"
              required
              value={form.categoryId}
              onChange={(e) => setForm((p) => ({ ...p, categoryId: e.target.value }))}
              error={errors.categoryId}
              options={[
                {
                  value: '',
                  label: categories.length ? 'Select expense category' : 'No expense categories loaded',
                },
                ...categories.map((c) => ({ value: c._id || c.id, label: c.name })),
              ]}
            />
          ) : null}
          <MoneyInput
            label="Monthly Limit"
            currency={currency}
            required
            value={form.limit}
            onChange={(val) => setForm((p) => ({ ...p, limit: val }))}
            error={errors.limit}
          />
          <Input
            label="Warning Threshold (%)"
            type="number"
            min="50"
            max="100"
            value={form.alertThresholdPct}
            onChange={(e) => setForm((p) => ({ ...p, alertThresholdPct: e.target.value }))}
            error={errors.alertThresholdPct}
            helperText="Trigger a warning alert when spending reaches this percentage."
          />
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(deletingBudget)}
        onClose={() => setDeletingBudget(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Budget"
        message={`Remove the ${deletingBudget?.categoryName} budget for ${formatPeriodLabel(periodKey)}?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
