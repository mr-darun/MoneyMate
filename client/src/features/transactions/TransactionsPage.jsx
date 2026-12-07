import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Search, Download, Receipt, MoreVertical, Pencil, Trash2 } from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input, Select } from '../../components/ui/Input';
import { DataTable } from '../../components/ui/DataTable';
import { Badge } from '../../components/ui/Badge';
import { Dropdown } from '../../components/ui/Dropdown';
import { ConfirmModal } from '../../components/ui/ConfirmModal';
import { TransactionFormModal } from '../../components/transactions/TransactionFormModal';
import { transactionService } from '../../services/financeService';
import { categoryService } from '../../services/userService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatMoney, formatShortDate } from '../../utils/formatters';

export function TransactionsPage() {
  const { currency, isAuthenticated } = useAuth();
  const { addToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [sortBy, setSortBy] = useState('occurredAt');
  const [sortDir, setSortDir] = useState('desc');

  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState(null);
  const [pagination, setPagination] = useState(null);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [modalOpen, setModalOpen] = useState(searchParams.get('new') === '1');
  const [editingTx, setEditingTx] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deletingTx, setDeletingTx] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setModalOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const loadTransactions = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    try {
      const sortParam = sortDir === 'desc' ? `-${sortBy}` : sortBy;
      const queryParams = {
        page,
        limit: 20,
        type: typeFilter !== 'all' ? typeFilter : undefined,
        categoryId: categoryFilter !== 'all' ? categoryFilter : undefined,
        search: search.trim() || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        sort: sortParam,
      };
      const [txRes, summaryRes, catList] = await Promise.all([
        transactionService.list(queryParams),
        transactionService.summary(queryParams),
        categoryService.list({ includeArchived: false }),
      ]);
      setRows(txRes.items);
      setPagination(txRes.pagination);
      setSummary(summaryRes);
      setCategories(catList);
    } catch (err) {
      if (!err?.isNetworkError) {
        setError(err?.message || 'Unable to load transactions.');
      }
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, page, typeFilter, categoryFilter, search, startDate, endDate, sortBy, sortDir]);

  useEffect(() => {
    loadTransactions();
  }, [loadTransactions]);

  async function handleSave(payload) {
    setSaving(true);
    try {
      if (editingTx) {
        await transactionService.update(editingTx._id || editingTx.id, payload);
        addToast({ variant: 'success', title: 'Transaction updated' });
      } else {
        await transactionService.create(payload);
        addToast({ variant: 'success', title: 'Transaction created' });
      }
      setModalOpen(false);
      setEditingTx(null);
      loadTransactions();
    } catch (err) {
      addToast({ variant: 'error', title: 'Save failed', description: err?.message });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!deletingTx) return;
    setDeleting(true);
    try {
      await transactionService.remove(deletingTx._id || deletingTx.id);
      addToast({ variant: 'success', title: 'Transaction deleted' });
      setDeletingTx(null);
      loadTransactions();
    } catch (err) {
      addToast({ variant: 'error', title: 'Delete failed', description: err?.message });
    } finally {
      setDeleting(false);
    }
  }

  async function handleExport() {
    try {
      const blob = await transactionService.exportCsv({
        type: typeFilter !== 'all' ? typeFilter : undefined,
        categoryId: categoryFilter !== 'all' ? categoryFilter : undefined,
        search: search.trim() || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `moneymate-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      addToast({ variant: 'error', title: 'CSV export failed', description: err?.message });
    }
  }

  const columns = [
    {
      key: 'occurredAt',
      header: 'Date',
      sortable: true,
      render: (row) => (
        <span className="text-xs" style={{ color: 'var(--mm-muted)' }}>
          {formatShortDate(row.occurredAt)}
        </span>
      ),
    },
    {
      key: 'title',
      header: 'Description',
      sortable: true,
      render: (row) => (
        <div>
          <p className="font-medium" style={{ color: 'var(--mm-text)' }}>
            {row.title}
          </p>
          {row.notes ? (
            <p className="text-xs truncate max-w-xs" style={{ color: 'var(--mm-muted)' }}>
              {row.notes}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'categoryName',
      header: 'Category',
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <Badge variant={row.type === 'transfer' ? 'indigo' : row.type === 'refund' ? 'success' : 'neutral'}>
            {row.categoryName || 'Uncategorized'}
          </Badge>
          {row.type === 'refund' ? <Badge variant="success">Refund</Badge> : null}
          {row.type === 'transfer' ? <Badge variant="indigo">Transfer</Badge> : null}
        </div>
      ),
    },
    {
      key: 'amountMinor',
      header: 'Amount',
      align: 'right',
      sortable: true,
      render: (row) => {
        const isCredit = row.type === 'income' || row.type === 'refund';
        const prefix = row.type === 'transfer' ? '' : isCredit ? '+' : '-';
        return (
          <span
            className="font-semibold"
            style={{
              color:
                row.type === 'transfer'
                  ? 'var(--mm-secondary)'
                  : isCredit
                  ? 'var(--mm-success)'
                  : 'var(--mm-text)',
            }}
          >
            {prefix}
            {formatMoney(row.amountMinor, currency)}
          </span>
        );
      },
    },
    {
      key: 'actions',
      header: '',
      align: 'right',
      render: (row) => (
        <Dropdown
          trigger={
            <button
              type="button"
              aria-label={`Actions for ${row.title}`}
              className="rounded-lg p-1.5 hover:bg-[var(--mm-elevated)] cursor-pointer"
              style={{ color: 'var(--mm-muted)' }}
            >
              <MoreVertical className="h-4 w-4" />
            </button>
          }
          items={[
            {
              label: 'Edit',
              icon: Pencil,
              onClick: () => {
                setEditingTx(row);
                setModalOpen(true);
              },
            },
            { divider: true },
            {
              label: 'Delete',
              icon: Trash2,
              danger: true,
              onClick: () => setDeletingTx(row),
            },
          ]}
        />
      ),
    },
  ];

  function handleSort(key) {
    if (sortBy === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(key);
      setSortDir('desc');
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Transactions"
        description="Search, filter, categorize, and export your income, expense, refund, and transfer ledger."
        actions={
          <>
            <Button variant="outline" leftIcon={Download} onClick={handleExport}>
              Export CSV
            </Button>
            <Button
              leftIcon={Plus}
              onClick={() => {
                setEditingTx(null);
                setModalOpen(true);
              }}
            >
              Add Transaction
            </Button>
          </>
        }
      />

      {summary ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card className="p-4">
            <p className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--mm-muted)' }}>
              Filtered Income
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums" style={{ color: 'var(--mm-success)' }}>
              {formatMoney(summary.incomeMinor, currency)}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--mm-muted)' }}>
              Filtered Net Expenses
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums" style={{ color: 'var(--mm-text)' }}>
              {formatMoney(summary.expenseMinor, currency)}
            </p>
          </Card>
          <Card className="p-4">
            <p className="text-xs font-medium uppercase tracking-wider" style={{ color: 'var(--mm-muted)' }}>
              Filtered Net Cashflow
            </p>
            <p className="mt-1 text-xl font-bold tabular-nums" style={{ color: 'var(--mm-primary)' }}>
              {formatMoney(summary.netMinor, currency)}
            </p>
          </Card>
        </div>
      ) : null}

      <Card>
        <CardContent className="pt-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Input
              aria-label="Search transactions"
              placeholder="Search merchant or note..."
              leftIcon={Search}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
            <Select
              aria-label="Filter by transaction type"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { value: 'all', label: 'All Types' },
                { value: 'income', label: 'Income' },
                { value: 'expense', label: 'Expenses' },
                { value: 'refund', label: 'Refunds' },
                { value: 'transfer', label: 'Transfers' },
              ]}
            />
            <Select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              options={[
                { value: 'all', label: 'All Categories' },
                ...categories.map((c) => ({ value: c._id || c.id, label: c.name })),
              ]}
            />
            <Input
              type="date"
              aria-label="Start date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPage(1);
              }}
            />
            <Input
              type="date"
              aria-label="End date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="mt-5">
            <DataTable
              columns={columns}
              rows={rows}
              loading={loading}
              error={error}
              onRetry={loadTransactions}
              sortBy={sortBy}
              sortDir={sortDir}
              onSort={handleSort}
              pagination={pagination}
              onPageChange={setPage}
              keyField="_id"
              emptyProps={{
                icon: Receipt,
                title: 'No transactions in your ledger',
                description:
                  'Record your first income, expense, refund, or transfer. All entries are validated in minor currency units.',
                action: (
                  <Button
                    size="sm"
                    leftIcon={Plus}
                    onClick={() => {
                      setEditingTx(null);
                      setModalOpen(true);
                    }}
                  >
                    Add First Transaction
                  </Button>
                ),
              }}
            />
          </div>
        </CardContent>
      </Card>

      <TransactionFormModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingTx(null);
        }}
        onSubmit={handleSave}
        initialTransaction={editingTx}
        categories={categories}
        currency={currency}
        submitting={saving}
      />

      <ConfirmModal
        open={Boolean(deletingTx)}
        onClose={() => setDeletingTx(null)}
        onConfirm={handleDelete}
        loading={deleting}
        title="Delete Transaction"
        message={`Delete "${deletingTx?.title}"? Associated budget utilization will recalculate automatically.`}
        confirmLabel="Delete"
      />
    </div>
  );
}
