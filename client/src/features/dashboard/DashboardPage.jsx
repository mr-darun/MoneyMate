import { useCallback, useEffect, useState } from 'react';
import { Wallet, ArrowDownLeft, ArrowUpRight, PiggyBank, Plus } from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Input';
import { IncomeExpenseChart } from '../../components/charts/IncomeExpenseChart';
import { ExpenseCategoryChart } from '../../components/charts/ExpenseCategoryChart';
import { RecentTransactionsCard } from '../../components/dashboard/RecentTransactionsCard';
import { BudgetProgressCard } from '../../components/dashboard/BudgetProgressCard';
import { SavingsGoalProgressCard } from '../../components/dashboard/SavingsGoalProgressCard';
import { AiInsightPanel } from '../../components/dashboard/AiInsightPanel';
import { TransactionFormModal } from '../../components/transactions/TransactionFormModal';
import { analyticsService, aiService } from '../../services/insightsService';
import { transactionService, budgetService, goalService } from '../../services/financeService';
import { categoryService } from '../../services/userService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { getCurrentPeriodKey, formatPeriodLabel } from '../../utils/formatters';

export function DashboardPage() {
  const { currency, isAuthenticated } = useAuth();
  const { addToast } = useToast();
  const [periodKey, setPeriodKey] = useState(getCurrentPeriodKey());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [overview, setOverview] = useState(null);
  const [cashflow, setCashflow] = useState([]);
  const [categoriesBreakdown, setCategoriesBreakdown] = useState([]);
  const [recentTransactions, setRecentTransactions] = useState([]);
  const [budgets, setBudgets] = useState([]);
  const [goals, setGoals] = useState([]);
  const [categories, setCategories] = useState([]);
  const [aiInsight, setAiInsight] = useState(null);

  const [txModalOpen, setTxModalOpen] = useState(false);
  const [savingTx, setSavingTx] = useState(false);

  const loadDashboard = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    try {
      const [ov, cf, cb, txRes, bList, gList, catList, insightRes] = await Promise.all([
        analyticsService.overview(periodKey),
        analyticsService.cashflow({ months: 6 }),
        analyticsService.categoryBreakdown({ type: 'expense', periodKey }),
        transactionService.list({ limit: 6, sort: '-occurredAt' }),
        budgetService.list(periodKey),
        goalService.list({ status: 'active' }),
        categoryService.list({ includeArchived: false }),
        aiService.getDashboardInsight(periodKey).catch(() => null),
      ]);
      setOverview(ov);
      setCashflow(cf);
      setCategoriesBreakdown(cb);
      setRecentTransactions(txRes.items);
      setBudgets(bList);
      setGoals(gList);
      setCategories(catList);
      setAiInsight(insightRes);
    } catch (err) {
      if (!err?.isNetworkError) {
        setError(err?.message || 'Failed to load dashboard data.');
      }
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, periodKey]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  async function handleCreateTransaction(payload) {
    setSavingTx(true);
    try {
      await transactionService.create(payload);
      setTxModalOpen(false);
      addToast({ variant: 'success', title: 'Transaction added' });
      loadDashboard();
    } catch (err) {
      addToast({ variant: 'error', title: 'Could not save transaction', description: err?.message });
    } finally {
      setSavingTx(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial Overview"
        description={`Summary for ${formatPeriodLabel(periodKey)}`}
        actions={
          <>
            <div className="w-44">
              <Select
                aria-label="Select billing period"
                value={periodKey}
                onChange={(e) => setPeriodKey(e.target.value)}
                options={[
                  { value: getCurrentPeriodKey(), label: formatPeriodLabel(getCurrentPeriodKey()) },
                  { value: '2026-11', label: 'November 2026' },
                  { value: '2026-10', label: 'October 2026' },
                ]}
              />
            </div>
            <Button leftIcon={Plus} onClick={() => setTxModalOpen(true)}>
              Quick Entry
            </Button>
          </>
        }
      />

      <section aria-label="Key financial metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Balance"
          amountMinor={overview?.totalBalanceMinor ?? null}
          currency={currency}
          icon={Wallet}
          accent="primary"
          loading={loading}
          subtitle="All tracked net cashflow"
        />
        <StatCard
          title="Monthly Income"
          amountMinor={overview?.incomeMinor ?? null}
          currency={currency}
          deltaPct={overview?.incomeDeltaPct ?? null}
          icon={ArrowDownLeft}
          accent="primary"
          loading={loading}
          subtitle="Inflows in selected period"
        />
        <StatCard
          title="Monthly Expenses"
          amountMinor={overview?.expenseMinor ?? null}
          currency={currency}
          deltaPct={overview?.expenseDeltaPct ?? null}
          icon={ArrowUpRight}
          accent="secondary"
          loading={loading}
          subtitle="Outflows in selected period"
        />
        <StatCard
          title="Net Savings"
          amountMinor={overview?.netMinor ?? null}
          currency={currency}
          icon={PiggyBank}
          accent="warning"
          loading={loading}
          subtitle={overview ? `${overview.savingsRatePct ?? 0}% savings rate` : 'Income minus expenses'}
        />
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <IncomeExpenseChart
            data={cashflow}
            currency={currency}
            loading={loading}
            error={error}
            onRetry={loadDashboard}
          />
        </div>
        <div>
          <ExpenseCategoryChart
            data={categoriesBreakdown}
            currency={currency}
            loading={loading}
            error={error}
            onRetry={loadDashboard}
          />
        </div>
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <RecentTransactionsCard
            transactions={recentTransactions}
            currency={currency}
            loading={loading}
            error={error}
            onRetry={loadDashboard}
            onAddClick={() => setTxModalOpen(true)}
          />
        </div>
        <div className="space-y-6">
          <AiInsightPanel insight={aiInsight} loading={loading} error={error} onRetry={loadDashboard} />
          <BudgetProgressCard budgets={budgets} currency={currency} loading={loading} error={error} onRetry={loadDashboard} />
          <SavingsGoalProgressCard goals={goals} currency={currency} loading={loading} error={error} onRetry={loadDashboard} />
        </div>
      </section>

      <TransactionFormModal
        open={txModalOpen}
        onClose={() => setTxModalOpen(false)}
        onSubmit={handleCreateTransaction}
        categories={categories}
        currency={currency}
        submitting={savingTx}
      />
    </div>
  );
}
