import mongoose from 'mongoose';
import { Budget } from '../../models/Budget.js';
import { Category } from '../../models/Category.js';
import { Transaction } from '../../models/Transaction.js';
import { User } from '../../models/User.js';
import { AppError } from '../../utils/http.js';
import { roundPct } from '../../utils/money.js';
import { getPeriodBounds, getPeriodKeyForDate } from '../../utils/period.js';
import { emitNotification } from '../notifications/notifications.service.js';

const THRESHOLD_LEVELS = [
  { key: 50, level: '50', label: '50%', severity: 'info', type: 'budget_warning' },
  { key: 75, level: '75', label: '75%', severity: 'warning', type: 'budget_warning' },
  { key: 90, level: '90', label: '90%', severity: 'warning', type: 'budget_warning' },
  { key: 100, level: '100', label: '100%', severity: 'critical', type: 'budget_exceeded' },
  { key: 101, level: 'above_100', label: 'above 100%', severity: 'critical', type: 'budget_exceeded' },
];

async function getSpentByCategoryMap(userId, periodKey, monthStartDay = 1) {
  const { start, end } = getPeriodBounds(periodKey, monthStartDay);
  const rows = await Transaction.aggregate([
    {
      $match: {
        userId: new mongoose.Types.ObjectId(userId),
        categoryId: { $ne: null },
        type: { $in: ['expense', 'refund'] },
        occurredAt: { $gte: start, $lt: end },
      },
    },
    {
      $group: {
        _id: { categoryId: '$categoryId', type: '$type' },
        totalMinor: { $sum: '$amountMinor' },
      },
    },
  ]);

  const map = new Map();
  for (const r of rows) {
    const catId = r._id.categoryId.toString();
    const prev = map.get(catId) || 0;
    const delta = r._id.type === 'refund' ? -r.totalMinor : r.totalMinor;
    map.set(catId, prev + delta);
  }
  for (const [k, v] of map.entries()) {
    map.set(k, Math.max(0, v));
  }
  return map;
}

function resolveAlertLevel(pct) {
  if (pct > 100) return 'above_100';
  if (pct >= 100) return '100';
  if (pct >= 90) return '90';
  if (pct >= 75) return '75';
  if (pct >= 50) return '50';
  return 'none';
}

function enrichBudget(budget, category, spentMinor) {
  const utilizationPct = roundPct(spentMinor, budget.limitMinor);
  const alertLevel = resolveAlertLevel(utilizationPct);
  const status =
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
      : 'on_track';

  return {
    ...budget,
    categoryName: category?.name || 'Category',
    categoryColor: category?.color || '#6366F1',
    spentMinor,
    remainingMinor: budget.limitMinor - spentMinor,
    utilizationPct,
    alertLevel,
    status,
  };
}

export async function evaluateBudgetAlerts(userId, categoryId, occurredAtOrPeriodKey, isPeriodKey = false) {
  const user = await User.findById(userId).select('monthStartDay').lean();
  const monthStartDay = user?.monthStartDay || 1;
  const periodKey = isPeriodKey
    ? occurredAtOrPeriodKey
    : getPeriodKeyForDate(occurredAtOrPeriodKey, monthStartDay);

  const budget = await Budget.findOne({ userId, categoryId, periodKey });
  if (!budget) return null;

  const spentMap = await getSpentByCategoryMap(userId, periodKey, monthStartDay);
  const spentMinor = spentMap.get(categoryId.toString()) || 0;
  const pct = roundPct(spentMinor, budget.limitMinor);
  const category = await Category.findById(categoryId).select('name').lean();
  const categoryName = category?.name || 'Category';

  const notifiedSet = new Set(budget.thresholdsNotified || []);
  let changed = false;

  for (const t of THRESHOLD_LEVELS) {
    const crossed = t.key === 101 ? pct > 100 : pct >= t.key;
    if (crossed && !notifiedSet.has(t.key)) {
      notifiedSet.add(t.key);
      changed = true;
      await emitNotification(userId, {
        type: t.type,
        severity: t.severity,
        title:
          t.key === 101
            ? `${categoryName} budget overspent (${pct}%)`
            : t.key === 100
            ? `${categoryName} budget reached 100%`
            : `${categoryName} budget reached ${t.label}`,
        message:
          t.key === 101
            ? `Spending for ${categoryName} is above 100% (${pct}%) of your ${periodKey} limit.`
            : `Spending for ${categoryName} reached ${pct}% of your ${periodKey} limit.`,
        relatedEntity: { kind: 'budget', id: budget._id },
        dedupeKey: `budget:${budget._id}:threshold:${t.key}`,
      });
    }
  }

  const nextLevel = resolveAlertLevel(pct);
  if (budget.lastAlertLevel !== nextLevel) {
    budget.lastAlertLevel = nextLevel;
    changed = true;
  }

  if (changed) {
    budget.thresholdsNotified = Array.from(notifiedSet).sort((a, b) => a - b);
    await budget.save();
  }

  return budget;
}

export async function listBudgets(userId, periodKey, monthStartDay = 1) {
  const [budgets, spentMap] = await Promise.all([
    Budget.find({ userId, periodKey }).lean(),
    getSpentByCategoryMap(userId, periodKey, monthStartDay),
  ]);

  const catIds = budgets.map((b) => b.categoryId);
  const categories = await Category.find({ _id: { $in: catIds }, userId }).lean();
  const catMap = new Map(categories.map((c) => [c._id.toString(), c]));

  return budgets.map((b) =>
    enrichBudget(
      b,
      catMap.get(b.categoryId.toString()),
      spentMap.get(b.categoryId.toString()) || 0
    )
  );
}

export async function createBudget(userId, payload, monthStartDay = 1) {
  const category = await Category.findOne({ _id: payload.categoryId, userId }).lean();
  if (!category) throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found');
  if (category.type !== 'expense') {
    throw new AppError(422, 'INVALID_CATEGORY_TYPE', 'Budgets can only target expense categories');
  }
  if (category.isArchived) {
    throw new AppError(422, 'CATEGORY_ARCHIVED', 'Cannot create budget for an archived category');
  }

  const budget = await Budget.create({
    userId,
    categoryId: payload.categoryId,
    periodKey: payload.periodKey,
    limitMinor: payload.limitMinor,
    alertThresholdPct: payload.alertThresholdPct ?? 75,
    notes: payload.notes,
  });

  const evaluated = await evaluateBudgetAlerts(userId, payload.categoryId, payload.periodKey, true);
  const spentMap = await getSpentByCategoryMap(userId, payload.periodKey, monthStartDay);
  const spentMinor = spentMap.get(payload.categoryId.toString()) || 0;
  return enrichBudget((evaluated || budget).toJSON(), category, spentMinor);
}

export async function updateBudget(userId, budgetId, payload, monthStartDay = 1) {
  const budget = await Budget.findOneAndUpdate(
    { _id: budgetId, userId },
    { $set: payload },
    { new: true, runValidators: true }
  );
  if (!budget) throw new AppError(404, 'BUDGET_NOT_FOUND', 'Budget not found');

  const evaluated = await evaluateBudgetAlerts(
    userId,
    budget.categoryId.toString(),
    budget.periodKey,
    true
  );

  const [category, spentMap] = await Promise.all([
    Category.findOne({ _id: budget.categoryId, userId }).lean(),
    getSpentByCategoryMap(userId, budget.periodKey, monthStartDay),
  ]);

  return enrichBudget(
    (evaluated || budget).toJSON(),
    category,
    spentMap.get(budget.categoryId.toString()) || 0
  );
}

export async function deleteBudget(userId, budgetId) {
  const deleted = await Budget.findOneAndDelete({ _id: budgetId, userId }).lean();
  if (!deleted) throw new AppError(404, 'BUDGET_NOT_FOUND', 'Budget not found');
  return { deleted: true };
}

export async function copyPreviousBudgets(userId, fromPeriodKey, toPeriodKey) {
  if (fromPeriodKey === toPeriodKey) {
    throw new AppError(422, 'INVALID_PERIOD', 'Source and target periods must differ');
  }
  const sourceBudgets = await Budget.find({ userId, periodKey: fromPeriodKey }).lean();
  if (!sourceBudgets.length) {
    return { copiedCount: 0 };
  }

  const existingTarget = await Budget.find({ userId, periodKey: toPeriodKey })
    .select('categoryId')
    .lean();
  const existingCatSet = new Set(existingTarget.map((b) => b.categoryId.toString()));

  const toInsert = sourceBudgets
    .filter((b) => !existingCatSet.has(b.categoryId.toString()))
    .map((b) => ({
      userId,
      categoryId: b.categoryId,
      periodType: b.periodType,
      periodKey: toPeriodKey,
      limitMinor: b.limitMinor,
      alertThresholdPct: b.alertThresholdPct,
      notes: b.notes,
    }));

  if (toInsert.length) {
    await Budget.insertMany(toInsert);
  }
  return { copiedCount: toInsert.length };
}
