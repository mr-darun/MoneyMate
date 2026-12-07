import mongoose from 'mongoose';
import { Transaction } from '../../models/Transaction.js';
import { Category } from '../../models/Category.js';
import { Budget } from '../../models/Budget.js';
import { SavingsGoal } from '../../models/SavingsGoal.js';
import { AppError } from '../../utils/http.js';
import { roundPct } from '../../utils/money.js';
import { getCurrentPeriodKey, getPeriodBounds } from '../../utils/period.js';

export function shiftPeriodKey(periodKey, deltaMonths) {
  const [y, m] = periodKey.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + deltaMonths, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function listPeriodKeysBetween(startDate, endExclusive) {
  const keys = [];
  const cursor = new Date(Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), 1));
  const limitDate = new Date(endExclusive.getTime() - 1);
  const endMonth = new Date(Date.UTC(limitDate.getUTCFullYear(), limitDate.getUTCMonth(), 1));

  while (cursor <= endMonth && keys.length < 24) {
    keys.push(`${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(2, '0')}`);
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
  return keys;
}

export function resolveAnalyticsRange(query = {}, monthStartDay = 1) {
  const currentKey = getCurrentPeriodKey(monthStartDay);
  const rangeType = query.rangeType || (query.periodKey ? 'custom_period' : 'current_month');

  if (rangeType === 'previous_month') {
    const pk = shiftPeriodKey(currentKey, -1);
    const { start, end } = getPeriodBounds(pk, monthStartDay);
    return {
      rangeType: 'previous_month',
      periodKey: pk,
      periodKeys: [pk],
      start,
      end,
      label: `Previous Month (${pk})`,
      year: Number(pk.slice(0, 4)),
    };
  }

  if (rangeType === 'yearly') {
    const year = Number(query.year) || new Date().getUTCFullYear();
    const start = new Date(Date.UTC(year, 0, 1, 0, 0, 0, 0));
    const end = new Date(Date.UTC(year + 1, 0, 1, 0, 0, 0, 0));
    const periodKeys = Array.from({ length: 12 }, (_, idx) => `${year}-${String(idx + 1).padStart(2, '0')}`);
    return {
      rangeType: 'yearly',
      periodKey: null,
      periodKeys,
      start,
      end,
      label: `Yearly Overview (${year})`,
      year,
    };
  }

  if (rangeType === 'custom') {
    if (!query.startDate || !query.endDate) {
      throw new AppError(422, 'INVALID_DATE_RANGE', 'startDate and endDate are required for custom range');
    }
    const start = new Date(`${query.startDate.slice(0, 10)}T00:00:00.000Z`);
    const endDay = new Date(`${query.endDate.slice(0, 10)}T00:00:00.000Z`);
    if (Number.isNaN(start.getTime()) || Number.isNaN(endDay.getTime()) || start > endDay) {
      throw new AppError(422, 'INVALID_DATE_RANGE', 'startDate must be before or equal to endDate');
    }
    const end = new Date(endDay.getTime() + 86400000);
    const spanDays = Math.round((end - start) / 86400000);
    if (spanDays > 732) {
      throw new AppError(422, 'RANGE_TOO_LARGE', 'Custom date range cannot exceed 2 years');
    }
    return {
      rangeType: 'custom',
      periodKey: null,
      periodKeys: listPeriodKeysBetween(start, end),
      start,
      end,
      label: `${query.startDate.slice(0, 10)} to ${query.endDate.slice(0, 10)}`,
      year: start.getUTCFullYear(),
    };
  }

  const pk = query.periodKey || currentKey;
  const { start, end } = getPeriodBounds(pk, monthStartDay);
  return {
    rangeType: rangeType === 'custom_period' ? 'current_month' : 'current_month',
    periodKey: pk,
    periodKeys: [pk],
    start,
    end,
    label: `Monthly Overview (${pk})`,
    year: Number(pk.slice(0, 4)),
  };
}

export async function aggregateRangeTotals(userObjectId, start, end) {
  const rows = await Transaction.aggregate([
    { $match: { userId: userObjectId, occurredAt: { $gte: start, $lt: end } } },
    {
      $group: {
        _id: '$type',
        totalMinor: { $sum: '$amountMinor' },
        count: { $sum: 1 },
      },
    },
  ]);

  let incomeMinor = 0;
  let grossExpenseMinor = 0;
  let refundMinor = 0;
  let transferMinor = 0;
  let transactionCount = 0;

  for (const r of rows) {
    transactionCount += r.count;
    if (r._id === 'income') incomeMinor = r.totalMinor;
    if (r._id === 'expense') grossExpenseMinor = r.totalMinor;
    if (r._id === 'refund') refundMinor = r.totalMinor;
    if (r._id === 'transfer') transferMinor = r.totalMinor;
  }

  const expenseMinor = Math.max(0, grossExpenseMinor - refundMinor);
  const netMinor = incomeMinor - expenseMinor;

  return {
    incomeMinor,
    expenseMinor,
    grossExpenseMinor,
    refundMinor,
    transferMinor,
    netMinor,
    savingsRatePct: roundPct(netMinor, incomeMinor),
    transactionCount,
  };
}

async function getCategoryExpenseMap(userObjectId, start, end, matchTypes = ['expense', 'refund']) {
  const rows = await Transaction.aggregate([
    {
      $match: {
        userId: userObjectId,
        categoryId: { $ne: null },
        type: { $in: matchTypes },
        occurredAt: { $gte: start, $lt: end },
      },
    },
    {
      $group: {
        _id: { categoryId: '$categoryId', type: '$type' },
        amountMinor: { $sum: '$amountMinor' },
        count: { $sum: 1 },
      },
    },
  ]);

  const grouped = new Map();
  for (const r of rows) {
    const id = r._id.categoryId.toString();
    const prev = grouped.get(id) || { amountMinor: 0, count: 0 };
    const delta = r._id.type === 'refund' ? -r.amountMinor : r.amountMinor;
    grouped.set(id, {
      amountMinor: prev.amountMinor + delta,
      count: prev.count + r.count,
    });
  }
  return grouped;
}

export async function getCategoryBreakdown(userId, range, type = 'expense') {
  const userObjectId = new mongoose.Types.ObjectId(userId);
  const matchTypes = type === 'expense' ? ['expense', 'refund'] : ['income'];
  const grouped = await getCategoryExpenseMap(userObjectId, range.start, range.end, matchTypes);

  const positiveEntries = Array.from(grouped.entries())
    .map(([id, val]) => ({ id, amountMinor: Math.max(0, val.amountMinor), count: val.count }))
    .filter((item) => item.amountMinor > 0)
    .sort((a, b) => b.amountMinor - a.amountMinor);

  const totalMinor = positiveEntries.reduce((s, r) => s + r.amountMinor, 0);
  const cats = positiveEntries.length
    ? await Category.find({ _id: { $in: positiveEntries.map((r) => r.id) }, userId }).lean()
    : [];
  const catMap = new Map(cats.map((c) => [c._id.toString(), c]));

  return positiveEntries.map((r) => {
    const cat = catMap.get(r.id);
    return {
      id: r.id,
      name: cat?.name || 'Uncategorized',
      color: cat?.color || '#6366F1',
      amountMinor: r.amountMinor,
      count: r.count,
      sharePct: roundPct(r.amountMinor, totalMinor),
    };
  });
}

export async function getCashflowSeries(userId, periodKeys, monthStartDay = 1) {
  const userObjectId = new mongoose.Types.ObjectId(userId);
  return Promise.all(
    periodKeys.map(async (pk) => {
      const { start, end } = getPeriodBounds(pk, monthStartDay);
      const totals = await aggregateRangeTotals(userObjectId, start, end);
      const [y, m] = pk.split('-').map(Number);
      const label = new Intl.DateTimeFormat('en-US', {
        month: 'short',
        year: '2-digit',
        timeZone: 'UTC',
      }).format(new Date(Date.UTC(y, m - 1, 1)));
      return {
        periodKey: pk,
        label,
        ...totals,
      };
    })
  );
}

export async function getSpendingPaceSeries(userId, range) {
  const userObjectId = new mongoose.Types.ObjectId(userId);
  const [txRows, budgets] = await Promise.all([
    Transaction.find({
      userId: userObjectId,
      type: { $in: ['expense', 'refund'] },
      occurredAt: { $gte: range.start, $lt: range.end },
    })
      .select('type amountMinor occurredAt')
      .sort({ occurredAt: 1 })
      .lean(),
    Budget.find({ userId, periodKey: { $in: range.periodKeys } }).lean(),
  ]);

  const totalBudgetMinor = budgets.reduce((s, b) => s + b.limitMinor, 0);
  const daysInRange = Math.max(1, Math.round((range.end - range.start) / 86400000));

  // For ranges > 62 days (e.g., yearly), group by month buckets; otherwise daily pace
  if (daysInRange > 62) {
    const buckets = new Map();
    for (const pk of range.periodKeys) {
      buckets.set(pk, 0);
    }
    for (const tx of txRows) {
      const d = new Date(tx.occurredAt);
      const pk = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
      if (buckets.has(pk)) {
        const delta = tx.type === 'refund' ? -tx.amountMinor : tx.amountMinor;
        buckets.set(pk, buckets.get(pk) + delta);
      }
    }
    let cumulative = 0;
    const totalMonths = Math.max(1, range.periodKeys.length);
    return range.periodKeys.map((pk, idx) => {
      const periodSpend = Math.max(0, buckets.get(pk) || 0);
      cumulative = Math.max(0, cumulative + periodSpend);
      const [y, m] = pk.split('-').map(Number);
      const label = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' }).format(
        new Date(Date.UTC(y, m - 1, 1))
      );
      return {
        day: label,
        periodSpendMinor: periodSpend,
        actualMinor: cumulative,
        idealMinor: Math.round((totalBudgetMinor * (idx + 1)) / totalMonths),
      };
    });
  }

  const dailySpend = new Array(daysInRange).fill(0);
  for (const tx of txRows) {
    const dayIdx = Math.min(
      daysInRange - 1,
      Math.max(0, Math.floor((new Date(tx.occurredAt) - range.start) / 86400000))
    );
    dailySpend[dayIdx] += tx.type === 'refund' ? -tx.amountMinor : tx.amountMinor;
  }

  let cumulative = 0;
  const pace = [];
  for (let i = 0; i < daysInRange; i += 1) {
    cumulative = Math.max(0, cumulative + dailySpend[i]);
    pace.push({
      day: i + 1,
      periodSpendMinor: Math.max(0, dailySpend[i]),
      actualMinor: cumulative,
      idealMinor: Math.round((totalBudgetMinor * (i + 1)) / daysInRange),
    });
  }
  return pace;
}

export async function getBudgetUtilizationSummary(userId, range) {
  const userObjectId = new mongoose.Types.ObjectId(userId);
  const [budgets, spentGrouped] = await Promise.all([
    Budget.find({ userId, periodKey: { $in: range.periodKeys } }).lean(),
    getCategoryExpenseMap(userObjectId, range.start, range.end, ['expense', 'refund']),
  ]);

  if (!budgets.length) return [];

  const byCat = new Map();
  for (const b of budgets) {
    const cid = b.categoryId.toString();
    byCat.set(cid, (byCat.get(cid) || 0) + b.limitMinor);
  }

  const catIds = Array.from(byCat.keys());
  const cats = await Category.find({ _id: { $in: catIds }, userId }).lean();
  const catMap = new Map(cats.map((c) => [c._id.toString(), c]));

  return catIds
    .map((cid) => {
      const limitMinor = byCat.get(cid) || 0;
      const spentMinor = Math.max(0, spentGrouped.get(cid)?.amountMinor || 0);
      const utilizationPct = roundPct(spentMinor, limitMinor);
      const cat = catMap.get(cid);
      return {
        categoryId: cid,
        categoryName: cat?.name || 'Category',
        categoryColor: cat?.color || '#6366F1',
        limitMinor,
        spentMinor,
        remainingMinor: limitMinor - spentMinor,
        utilizationPct,
        status:
          utilizationPct > 100
            ? 'above_100'
            : utilizationPct >= 100
            ? 'at_limit'
            : utilizationPct >= 90
            ? 'critical_warning'
            : utilizationPct >= 75
            ? 'warning'
            : utilizationPct >= 50
            ? 'watch'
            : 'on_track',
      };
    })
    .sort((a, b) => b.utilizationPct - a.utilizationPct);
}

export async function buildFinancialReport(userId, userContext, query = {}) {
  const monthStartDay = userContext.monthStartDay || 1;
  const range = resolveAnalyticsRange(query, monthStartDay);
  const userObjectId = new mongoose.Types.ObjectId(userId);

  const comparisonCount = Number(query.months) || 6;
  const comparisonKeys =
    range.rangeType === 'yearly' || range.rangeType === 'custom'
      ? range.periodKeys
      : Array.from({ length: comparisonCount }, (_, idx) =>
          shiftPeriodKey(range.periodKey, idx - (comparisonCount - 1))
        );

  const prevStart = new Date(range.start.getTime() - (range.end - range.start));
  const prevEnd = range.start;

  const [
    currentTotals,
    previousTotals,
    allTimeRows,
    monthlyComparison,
    categoryBreakdown,
    spendingTrends,
    budgetUtilization,
    rawGoals,
    recentTxDocs,
  ] = await Promise.all([
    aggregateRangeTotals(userObjectId, range.start, range.end),
    aggregateRangeTotals(userObjectId, prevStart, prevEnd),
    Transaction.aggregate([
      { $match: { userId: userObjectId } },
      { $group: { _id: '$type', totalMinor: { $sum: '$amountMinor' } } },
    ]),
    getCashflowSeries(userId, comparisonKeys, monthStartDay),
    getCategoryBreakdown(userId, range, 'expense'),
    getSpendingPaceSeries(userId, range),
    getBudgetUtilizationSummary(userId, range),
    SavingsGoal.find({ userId }).sort({ createdAt: -1 }).lean(),
    Transaction.find({ userId: userObjectId, occurredAt: { $gte: range.start, $lt: range.end } })
      .sort({ occurredAt: -1 })
      .limit(15)
      .lean(),
  ]);

  let allIncome = 0;
  let allExpense = 0;
  let allRefund = 0;
  for (const r of allTimeRows) {
    if (r._id === 'income') allIncome = r.totalMinor;
    if (r._id === 'expense') allExpense = r.totalMinor;
    if (r._id === 'refund') allRefund = r.totalMinor;
  }

  const totalBudgetMinor = budgetUtilization.reduce((s, b) => s + b.limitMinor, 0);
  const daysInRange = Math.max(1, Math.round((range.end - range.start) / 86400000));
  const now = new Date();
  const elapsedDays =
    now >= range.end
      ? daysInRange
      : now <= range.start
      ? 1
      : Math.max(1, Math.ceil((now - range.start) / 86400000));
  const projectedSpendMinor = Math.round((currentTotals.expenseMinor / elapsedDays) * daysInRange);

  const monthCount = Math.max(1, range.periodKeys.length);

  const savingsGoals = rawGoals.map((g) => ({
    id: g._id.toString(),
    name: g.name,
    currentAmountMinor: g.currentAmountMinor,
    targetAmountMinor: g.targetAmountMinor,
    remainingMinor: Math.max(0, g.targetAmountMinor - g.currentAmountMinor),
    progressPct: Math.min(100, roundPct(g.currentAmountMinor, g.targetAmountMinor)),
    status: g.status,
    priority: g.priority,
    targetDate: g.targetDate,
  }));

  const txCatIds = [...new Set(recentTxDocs.filter((t) => t.categoryId).map((t) => t.categoryId.toString()))];
  const txCats = txCatIds.length ? await Category.find({ _id: { $in: txCatIds }, userId }).lean() : [];
  const txCatMap = new Map(txCats.map((c) => [c._id.toString(), c.name]));

  const recentTransactions = recentTxDocs.map((t) => ({
    id: t._id.toString(),
    title: t.title,
    type: t.type,
    amountMinor: t.amountMinor,
    occurredAt: t.occurredAt,
    paymentMethod: t.paymentMethod,
    categoryName: t.type === 'transfer' && !t.categoryId ? 'Transfer' : txCatMap.get(t.categoryId?.toString()) || 'Uncategorized',
  }));

  return {
    meta: {
      rangeType: range.rangeType,
      label: range.label,
      periodKey: range.periodKey,
      year: range.year,
      startDate: range.start.toISOString().slice(0, 10),
      endDate: new Date(range.end.getTime() - 1).toISOString().slice(0, 10),
      currency: userContext.currency || 'USD',
      generatedAt: new Date().toISOString(),
    },
    summary: {
      totalBalanceMinor: allIncome + allRefund - allExpense,
      ...currentTotals,
      avgIncomeMinor: Math.round(currentTotals.incomeMinor / monthCount),
      avgExpenseMinor: Math.round(currentTotals.expenseMinor / monthCount),
      incomeDeltaPct:
        previousTotals.incomeMinor > 0
          ? roundPct(currentTotals.incomeMinor - previousTotals.incomeMinor, previousTotals.incomeMinor)
          : null,
      expenseDeltaPct:
        previousTotals.expenseMinor > 0
          ? roundPct(currentTotals.expenseMinor - previousTotals.expenseMinor, previousTotals.expenseMinor)
          : null,
      totalBudgetMinor,
      projectedSpendMinor,
    },
    monthlyComparison,
    categoryBreakdown,
    spendingTrends,
    budgetUtilization,
    savingsGoals,
    recentTransactions,
  };
}
