import { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input, Select, MoneyInput } from '../ui/Input';
import { decimalToMinorUnits, getCurrencyDecimals } from '../../utils/formatters';

function minorToDecimalString(amountMinor, currency = 'USD') {
  if (!amountMinor) return '';
  const decimals = getCurrencyDecimals(currency);
  return (amountMinor / 10 ** decimals).toFixed(decimals);
}

const INITIAL_STATE = {
  type: 'expense',
  title: '',
  amount: '',
  categoryId: '',
  occurredAt: new Date().toISOString().slice(0, 10),
  paymentMethod: 'debit_card',
  notes: '',
  tags: '',
};

const TX_TYPES = [
  { id: 'expense', label: 'Expense' },
  { id: 'income', label: 'Income' },
  { id: 'refund', label: 'Refund' },
  { id: 'transfer', label: 'Transfer' },
];

export function TransactionFormModal({
  open,
  onClose,
  onSubmit,
  initialTransaction = null,
  categories = [],
  currency = 'USD',
  submitting = false,
}) {
  const [form, setForm] = useState(INITIAL_STATE);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!open) return;
    setErrors({});
    if (initialTransaction) {
      setForm({
        type: initialTransaction.type || 'expense',
        title: initialTransaction.title || '',
        amount: minorToDecimalString(initialTransaction.amountMinor, currency),
        categoryId: initialTransaction.categoryId || '',
        occurredAt: initialTransaction.occurredAt
          ? new Date(initialTransaction.occurredAt).toISOString().slice(0, 10)
          : new Date().toISOString().slice(0, 10),
        paymentMethod: initialTransaction.paymentMethod || 'debit_card',
        notes: initialTransaction.notes || '',
        tags: Array.isArray(initialTransaction.tags) ? initialTransaction.tags.join(', ') : '',
      });
    } else {
      setForm({
        ...INITIAL_STATE,
        occurredAt: new Date().toISOString().slice(0, 10),
      });
    }
  }, [open, initialTransaction, currency]);

  const targetCategoryType = form.type === 'refund' ? 'expense' : form.type;
  const filteredCategories = categories.filter(
    (cat) => !cat.isArchived && (form.type === 'transfer' || cat.type === targetCategoryType)
  );

  function handleSubmit(e) {
    e.preventDefault();
    const next = {};
    if (!form.title.trim()) next.title = 'Description is required.';
    const amountMinor = decimalToMinorUnits(form.amount, currency);
    if (!amountMinor || amountMinor <= 0) next.amount = 'Enter a positive amount.';
    if (form.type !== 'transfer' && !form.categoryId) {
      next.categoryId = 'Select a category.';
    }
    if (!form.occurredAt) next.occurredAt = 'Date is required.';

    setErrors(next);
    if (Object.keys(next).length > 0) return;

    const parsedTags = form.tags
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 8);

    onSubmit?.({
      type: form.type,
      title: form.title.trim(),
      amountMinor,
      currency,
      categoryId: form.categoryId || null,
      occurredAt: new Date(`${form.occurredAt}T12:00:00.000Z`).toISOString(),
      paymentMethod: form.paymentMethod,
      notes: form.notes.trim() || undefined,
      tags: parsedTags,
    });
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={initialTransaction ? 'Edit Transaction' : 'Add Transaction'}
      description="Transfers do not inflate income/expenses; refunds offset expense budgets."
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="mm-transaction-form" loading={submitting}>
            {initialTransaction ? 'Save Changes' : 'Save Transaction'}
          </Button>
        </>
      }
    >
      <form id="mm-transaction-form" onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="grid grid-cols-4 gap-1.5 rounded-xl p-1" style={{ backgroundColor: 'var(--mm-bg)' }}>
          {TX_TYPES.map((t) => {
            const active = form.type === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, type: t.id, categoryId: '' }))}
                className="h-9 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                style={{
                  backgroundColor: active ? 'var(--mm-card)' : 'transparent',
                  color: active ? 'var(--mm-primary)' : 'var(--mm-muted)',
                  boxShadow: active ? 'var(--mm-shadow-sm)' : 'none',
                }}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <Input
          label="Title / Merchant"
          required
          placeholder="e.g., Whole Foods Market"
          value={form.title}
          onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
          error={errors.title}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <MoneyInput
            currency={currency}
            required
            value={form.amount}
            onChange={(val) => setForm((p) => ({ ...p, amount: val }))}
            error={errors.amount}
          />
          <Input
            label="Date"
            type="date"
            required
            value={form.occurredAt}
            onChange={(e) => setForm((p) => ({ ...p, occurredAt: e.target.value }))}
            error={errors.occurredAt}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            label={form.type === 'transfer' ? 'Category (optional)' : 'Category'}
            required={form.type !== 'transfer'}
            value={form.categoryId}
            onChange={(e) => setForm((p) => ({ ...p, categoryId: e.target.value }))}
            error={errors.categoryId}
            options={[
              {
                value: '',
                label:
                  form.type === 'transfer'
                    ? 'Internal Transfer (No category)'
                    : filteredCategories.length
                    ? `Select ${targetCategoryType} category`
                    : `No ${targetCategoryType} categories loaded`,
              },
              ...filteredCategories.map((c) => ({ value: c._id || c.id, label: c.name })),
            ]}
          />
          <Select
            label="Payment Method"
            value={form.paymentMethod}
            onChange={(e) => setForm((p) => ({ ...p, paymentMethod: e.target.value }))}
            options={[
              { value: 'debit_card', label: 'Debit Card' },
              { value: 'credit_card', label: 'Credit Card' },
              { value: 'bank_transfer', label: 'Bank Transfer' },
              { value: 'upi', label: 'UPI / Instant' },
              { value: 'wallet', label: 'Digital Wallet' },
              { value: 'cash', label: 'Cash' },
              { value: 'other', label: 'Other' },
            ]}
          />
        </div>

        <Input
          label="Tags (comma separated)"
          placeholder="e.g., groceries, weekly"
          value={form.tags}
          onChange={(e) => setForm((p) => ({ ...p, tags: e.target.value }))}
        />

        <Input
          label="Notes (optional)"
          placeholder="Optional memo or reference"
          value={form.notes}
          onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
        />
      </form>
    </Modal>
  );
}
