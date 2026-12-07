import { useCallback, useEffect, useState } from 'react';
import {
  TrendingUp,
  Percent,
  Wallet,
  ArrowUpRight,
  Download,
  FileText,
  Target,
  Receipt,
} from 'lucide-react';
import { PageHeader } from '../../components/layout/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input, Select } from '../../components/ui/Input';
import { StatCard } from '../../components/ui/StatCard';
import { Badge, ProgressBar } from '../../components/ui/Badge';
import { EmptyState, Skeleton } from '../../components/ui/Skeleton';
import { IncomeExpenseChart } from '../../components/charts/IncomeExpenseChart';
import { ExpenseCategoryChart } from '../../components/charts/ExpenseCategoryChart';
import { SpendingTrendLineChart } from '../../components/charts/SpendingTrendLineChart';
import { SpendingPaceChart } from '../../components/charts/SpendingPaceChart';
import { analyticsService } from '../../services/insightsService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { formatMoney, formatShortDate } from '../../utils/formatters';

export function AnalyticsPage() {
  const { currency, isAuthenticated } = useAuth();
  const { addToast } = useToast();

  const currentYear = new Date().getFullYear();
  const [rangeType, setRangeType] = useState('current_month');
  const [year, setYear] = useState(String(currentYear));
  const [startDate, setStartDate] = useState(new Date(currentYear, new Date().getMonth(), 1).toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState(new Date().toISOString().slice(0, 10));

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState('');
  const [error, setError] = useState(null);

  const buildFilterParams = useCallback(() => {
    if (rangeType === 'yearly') {
      return { rangeType: 'yearly', year: Number(year) };
    }
    if (rangeType === 'custom') {
      return { rangeType: 'custom', startDate, endDate };
    }
    return { rangeType };
  }, [rangeType, year, startDate, endDate]);

  const loadAnalytics = useCallback(async () => {
    if (!isAuthenticated) return;
    if (rangeType === 'custom' && (!startDate || !endDate || startDate > endDate)) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await analyticsService.report(buildFilterParams());
      setReport(data);
    } catch (err) {
      if (!err?.isNetworkError) {
        setError(err?.message || 'Unable to load analytics.');
      }
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, rangeType, startDate, endDate, buildFilterParams]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  async function handleExport(format) {
    setExporting(format);
    try {
      const blob = await analyticsService.exportReport({
        ...buildFilterParams(),
        format,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `moneymate-report-${rangeType}-${new Date().toISOString().slice(0, 10)}.${format}`;
      a.click();
      URL.revokeObjectURL(url);
      addToast({ variant: 'success', title: `Report exported as ${format.toUpperCase()}` });
    } catch (err) {
      addToast({ variant: 'error', title: 'Export failed', description: err?.message });
    } finally {
      setExporting('');
    }
  }

  const summary = report?.summary;
  const activeCurrency = report?.meta?.currency || currency;
  const monthlyComparison = report?.monthlyComparison || [];
  const categoryBreakdown = report?.categoryBreakdown || [];
  const spendingTrends = report?.spendingTrends || [];
  const budgetUtilization = report?.budgetUtilization || [];
  const savingsGoals = report?.savingsGoals || [];
  const recentTransactions = report?.recentTransactions || [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Financial Analytics &amp; Reports"
        description={
          report?.meta
            ? `${report.meta.label} • ${report.meta.startDate} to ${report.meta.endDate}`
            : 'Income vs expense trends, category distribution, budget utilization, and exportable reports.'
        }
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              leftIcon={Download}
              loading={exporting === 'csv'}
              onClick={() => handleExport('csv')}
            >
              Export CSV
            </Button>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={FileText}
              loading={exporting === 'pdf'}
              onClick={() => handleExport('pdf')}
            >
              Export PDF
            </Button>
          </>
        }
      />

      {/* Filter Bar */}
      <Card>
        <CardContent className="pt-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Select
              label="Reporting Period"
              value={rangeType}
              onChange={(e) => setRangeType(e.target.value)}
              options={[
                { value: 'current_month', label: 'Current Month' },
                { value: 'previous_month', label: 'Previous Month' },
                { value: 'yearly', label: 'Yearly Overview' },
                { value: 'custom', label: 'Custom Date Range' },
              ]}
            />

            {rangeType === 'yearly' ? (
              <Select
                label="Year"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                options={[
                  { value: String(currentYear), label: String(currentYear) },
                  { value: String(currentYear - 1), label: String(currentYear - 1) },
                  { value: String(currentYear - 2), label: String(currentYear - 2) },
                ]}
              />
            ) : null}

            {rangeType === 'custom' ? (
              <>
                <Input
                  label="Start Date"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
                <Input
                  label="End Date"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Period Income"
          amountMinor={summary?.incomeMinor ?? null}
          currency={activeCurrency}
          deltaPct={summary?.incomeDeltaPct ?? null}
          icon={TrendingUp}
          loading={loading}
          subtitle="Verified inflows"
        />
        <StatCard
          title="Net Expenses"
          amountMinor={summary?.expenseMinor ?? null}
          currency={activeCurrency}
          deltaPct={summary?.expenseDeltaPct ?? null}
          icon={ArrowUpRight}
          accent="secondary"
          loading={loading}
          subtitle="Net of refunds"
        />
        <StatCard
          title="Net Savings"
          amountMinor={summary?.netMinor ?? null}
          currency={activeCurrency}
          icon={Percent}
          accent="primary"
          loading={loading}
          subtitle={summary ? `${summary.savingsRatePct ?? 0}% savings rate` : 'Savings efficiency'}
        />
        <StatCard
          title="Total Balance"
          amountMinor={summary?.totalBalanceMinor ?? null}
          currency={activeCurrency}
          icon={Wallet}
          accent="warning"
          loading={loading}
          subtitle={summary ? `${summary.transactionCount} transactions in range` : 'All-time ledger balance'}
        />
      </div>

      {/* Bar Chart + Donut Chart */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <IncomeExpenseChart
            data={monthlyComparison}
            currency={activeCurrency}
            loading={loading}
            error={error}
            onRetry={loadAnalytics}
            title="Monthly Income vs Expense Comparison"
          />
        </div>
        <div>
          <ExpenseCategoryChart
            data={categoryBreakdown}
            currency={activeCurrency}
            loading={loading}
            error={error}
            onRetry={loadAnalytics}
          />
        </div>
      </div>

      {/* Line Chart + Spending Pace Chart */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <SpendingTrendLineChart
          data={monthlyComparison}
          currency={activeCurrency}
          loading={loading}
          error={error}
          onRetry={loadAnalytics}
        />
        <SpendingPaceChart
          data={spendingTrends}
          currency={activeCurrency}
          loading={loading}
          error={error}
          onRetry={loadAnalytics}
        />
      </div>

      {/* Progress Indicators: Budget Utilization & Savings Goal Progress */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Budget Utilization</CardTitle>
            <CardDescription>Category spending vs allocated limits in selected period</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : !budgetUtilization.length ? (
              <EmptyState
                icon={Wallet}
                title="No budgets in selected period"
                description="Create category budgets to measure utilization across periods."
              />
            ) : (
              <div className="space-y-4">
                {budgetUtilization.map((b) => (
                  <div key={b.categoryId} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold" style={{ color: 'var(--mm-text)' }}>
                        {b.categoryName}
                      </span>
                      <div className="flex items-center gap-2 tabular-nums">
                        <span style={{ color: 'var(--mm-muted)' }}>
                          {formatMoney(b.spentMinor, activeCurrency)} / {formatMoney(b.limitMinor, activeCurrency)}
                        </span>
                        <Badge variant={b.utilizationPct >= 100 ? 'danger' : b.utilizationPct >= 75 ? 'warning' : 'success'}>
                          {b.utilizationPct}%
                        </Badge>
                      </div>
                    </div>
                    <ProgressBar value={b.utilizationPct} warningThreshold={75} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Savings Goal Progress</CardTitle>
            <CardDescription>Milestone completion across active and completed goals</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : !savingsGoals.length ? (
              <EmptyState
                icon={Target}
                title="No savings goals tracked"
                description="Create savings goals to track target progress inside financial reports."
              />
            ) : (
              <div className="space-y-4">
                {savingsGoals.map((g) => (
                  <div key={g.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold" style={{ color: 'var(--mm-text)' }}>
                        {g.name}
                      </span>
                      <div className="flex items-center gap-2 tabular-nums">
                        <span style={{ color: 'var(--mm-muted)' }}>
                          {formatMoney(g.currentAmountMinor, activeCurrency)} /{' '}
                          {formatMoney(g.targetAmountMinor, activeCurrency)}
                        </span>
                        <Badge variant={g.status === 'completed' ? 'success' : 'indigo'}>
                          {g.progressPct}%
                        </Badge>
                      </div>
                    </div>
                    <ProgressBar value={g.progressPct} warningThreshold={101} />
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Monthly / Yearly Report Breakdown & Transaction History Summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Monthly &amp; Yearly Financial Report</CardTitle>
            <CardDescription>Period-by-period verified income, expenses, and savings rate</CardDescription>
          </CardHeader>
          <CardContent>
            {!monthlyComparison.length ? (
              <EmptyState
                icon={FileText}
                title="No report rows available"
                description="Select a period with recorded activity or export once connected."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b" style={{ borderColor: 'var(--mm-border)', color: 'var(--mm-muted)' }}>
                      <th className="py-2.5 pr-3 font-semibold uppercase">Period</th>
                      <th className="py-2.5 px-2 text-right font-semibold uppercase">Income</th>
                      <th className="py-2.5 px-2 text-right font-semibold uppercase">Expense</th>
                      <th className="py-2.5 pl-2 text-right font-semibold uppercase">Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y tabular-nums" style={{ borderColor: 'var(--mm-border)' }}>
                    {monthlyComparison.map((row) => (
                      <tr key={row.periodKey}>
                        <td className="py-2.5 pr-3 font-medium" style={{ color: 'var(--mm-text)' }}>
                          {row.label}
                        </td>
                        <td className="py-2.5 px-2 text-right" style={{ color: 'var(--mm-success)' }}>
                          {formatMoney(row.incomeMinor, activeCurrency)}
                        </td>
                        <td className="py-2.5 px-2 text-right" style={{ color: 'var(--mm-text)' }}>
                          {formatMoney(row.expenseMinor, activeCurrency)}
                        </td>
                        <td className="py-2.5 pl-2 text-right font-semibold" style={{ color: 'var(--mm-primary)' }}>
                          {row.savingsRatePct}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Transaction History Summary</CardTitle>
            <CardDescription>Most recent entries inside the filtered range</CardDescription>
          </CardHeader>
          <CardContent>
            {!recentTransactions.length ? (
              <EmptyState
                icon={Receipt}
                title="No transactions in selected range"
                description="Transactions matching the active filter will appear here."
              />
            ) : (
              <ul className="divide-y" style={{ borderColor: 'var(--mm-border)' }}>
                {recentTransactions.slice(0, 8).map((tx) => (
                  <li key={tx.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0 text-xs">
                    <div className="min-w-0">
                      <p className="truncate font-medium" style={{ color: 'var(--mm-text)' }}>
                        {tx.title}
                      </p>
                      <p style={{ color: 'var(--mm-muted)' }}>
                        {tx.categoryName} • {formatShortDate(tx.occurredAt)}
                      </p>
                    </div>
                    <span
                      className="shrink-0 font-semibold tabular-nums"
                      style={{
                        color:
                          tx.type === 'income' || tx.type === 'refund'
                            ? 'var(--mm-success)'
                            : tx.type === 'transfer'
                            ? 'var(--mm-secondary)'
                            : 'var(--mm-text)',
                      }}
                    >
                      {tx.type === 'transfer' ? '' : tx.type === 'income' || tx.type === 'refund' ? '+' : '-'}
                      {formatMoney(tx.amountMinor, activeCurrency)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
