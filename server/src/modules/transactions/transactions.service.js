import mongoose from 'mongoose';
import { Transaction } from '../../models/Transaction.js';
import { Category } from '../../models/Category.js';
import { SavingsGoal } from '../../models/SavingsGoal.js';
import { GoalContribution } from '../../models/GoalContribution.js';
import { AppError } from '../../utils/http.js';
import { buildCsv } from '../../utils/csv.js';
import { evaluateBudgetAlerts } from '../budgets/budgets.service.js';

function buildFilter(userId, query) {
  const filter = { userId: new mongoose.Types.ObjectId(userId) };
  if (query.type) filter.type = query.type;
  if (query.categoryId) filter.categoryId = new mongoose.Types.ObjectId(query.categoryId);
  if (query.goalId) filter.goalId = new mongoose.Types.ObjectId(query.goalId);
  if (query.paymentMethod) filter.paymentMethod = query.paymentMethod;

  if (query.startDate || query.endDate) {
    filter.occurredAt = {};
    if (query.startDate) filter.occurredAt.$gte = new Date(query.startDate);
    if (query.endDate) filter.occurredAt.$lte = new Date(query.endDate);
  }

  if (query.search) {
    const escaped = query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');
    filter.$or = [{ title: regex }, { notes: regex }];
  }

  return filter;
}

function parseSort(sortStr) {
  const desc = sortStr.startsWith('-');
  const field = desc ? sortStr.slice(1) : sortStr;
  return { [field]: desc ? -1 : 1, _id: -1 };
}

async function validateOwnedCategory(userId, categoryId, txType) {
  if (txType === 'transfer' && !categoryId) {
    return null;
  }
  if (!categoryId) {
    throw new AppError(422, 'CATEGORY_REQUIRED', `Category is required for ${txType} transactions`);
  }
  const cat = await Category.findOne({ _id: categoryId, userId }).lean();
  if (!cat) throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found');
  if (cat.isArchived) throw new AppError(422, 'CATEGORY_ARCHIVED', 'Category is archived');

  const expectedCategoryType = txType === 'refund' ? 'expense' : txType;
  if (txType !== 'transfer' && cat.type !== expectedCategoryType) {
    throw new AppError(
      422,
      'CATEGORY_TYPE_MISMATCH',
      `Category type '${cat.type}' does not match transaction type '${txType}'`
    );
  }
  return cat;
}

async function enrichTransactions(userId, items) {
  if (!items.length) return [];
  const catIds = [...new Set(items.filter((t) => t.categoryId).map((t) => t.categoryId.toString()))];
  const cats = catIds.length ? await Category.find({ _id: { $in: catIds }, userId }).lean() : [];
  const catMap = new Map(cats.map((c) => [c._id.toString(), c]));

  return items.map((t) => {
    const cat = t.categoryId ? catMap.get(t.categoryId.toString()) : null;
    return {
      ...t,
      categoryName: t.type === 'transfer' && !cat ? 'Transfer' : cat?.name || 'Uncategorized',
      categoryColor: cat?.color || '#6366F1',
    };
  });
}

function affectsBudget(txType) {
  return txType === 'expense' || txType === 'refund';
}

export async function listTransactions(userId, query) {
  const filter = buildFilter(userId, query);
  const sort = parseSort(query.sort || '-occurredAt');
  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    Transaction.find(filter).sort(sort).skip(skip).limit(query.limit).lean(),
    Transaction.countDocuments(filter),
  ]);

  const enriched = await enrichTransactions(userId, items);
  return {
    items: enriched,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getTransactionSummary(userId, query) {
  const filter = buildFilter(userId, query);
  const rows = await Transaction.aggregate([
    { $match: filter },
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
  let count = 0;

  for (const r of rows) {
    count += r.count;
    if (r._id === 'income') incomeMinor = r.totalMinor;
    if (r._id === 'expense') grossExpenseMinor = r.totalMinor;
    if (r._id === 'refund') refundMinor = r.totalMinor;
    if (r._id === 'transfer') transferMinor = r.totalMinor;
  }

  const expenseMinor = Math.max(0, grossExpenseMinor - refundMinor);

  return {
    incomeMinor,
    expenseMinor,
    grossExpenseMinor,
    refundMinor,
    transferMinor,
    netMinor: incomeMinor - expenseMinor,
    count,
  };
}

export async function getTransactionById(userId, txId) {
  const tx = await Transaction.findOne({ _id: txId, userId }).lean();
  if (!tx) throw new AppError(404, 'TRANSACTION_NOT_FOUND', 'Transaction not found');
  const [enriched] = await enrichTransactions(userId, [tx]);
  return enriched;
}

export async function createTransaction(userId, payload, userCurrency = 'USD') {
  const category = await validateOwnedCategory(userId, payload.categoryId, payload.type);

  if (payload.goalId) {
    const goal = await SavingsGoal.findOne({ _id: payload.goalId, userId }).lean();
    if (!goal) throw new AppError(404, 'GOAL_NOT_FOUND', 'Savings goal not found');
  }

  const tx = await Transaction.create({
    userId,
    categoryId: category ? category._id : null,
    goalId: payload.goalId || null,
    type: payload.type,
    amountMinor: payload.amountMinor,
    currency: payload.currency || userCurrency,
    title: payload.title,
    notes: payload.notes,
    occurredAt: payload.occurredAt,
    paymentMethod: payload.paymentMethod,
    tags: payload.tags || [],
  });

  if (affectsBudget(payload.type) && category) {
    await evaluateBudgetAlerts(userId, category._id.toString(), payload.occurredAt);
  }

  return {
    ...tx.toJSON(),
    categoryName: payload.type === 'transfer' && !category ? 'Transfer' : category?.name || 'Uncategorized',
    categoryColor: category?.color || '#6366F1',
  };
}

export async function updateTransaction(userId, txId, payload) {
  const existing = await Transaction.findOne({ _id: txId, userId });
  if (!existing) throw new AppError(404, 'TRANSACTION_NOT_FOUND', 'Transaction not found');

  const nextType = payload.type || existing.type;
  const nextCategoryId =
    payload.categoryId !== undefined
      ? payload.categoryId
      : existing.categoryId
      ? existing.categoryId.toString()
      : null;

  const category = await validateOwnedCategory(userId, nextCategoryId, nextType);

  const prevCategoryId = existing.categoryId ? existing.categoryId.toString() : null;
  const prevOccurredAt = existing.occurredAt;
  const prevType = existing.type;

  Object.assign(existing, payload);
  if (nextType === 'transfer' && payload.categoryId === undefined && !category) {
    existing.categoryId = null;
  }
  await existing.save();

  if (affectsBudget(prevType) && prevCategoryId) {
    await evaluateBudgetAlerts(userId, prevCategoryId, prevOccurredAt);
  }
  if (affectsBudget(existing.type) && existing.categoryId) {
    await evaluateBudgetAlerts(userId, existing.categoryId.toString(), existing.occurredAt);
  }

  return {
    ...existing.toJSON(),
    categoryName: existing.type === 'transfer' && !category ? 'Transfer' : category?.name || 'Uncategorized',
    categoryColor: category?.color || '#6366F1',
  };
}

export async function deleteTransaction(userId, txId) {
  const existing = await Transaction.findOneAndDelete({ _id: txId, userId }).lean();
  if (!existing) throw new AppError(404, 'TRANSACTION_NOT_FOUND', 'Transaction not found');

  const linkedContrib = await GoalContribution.findOneAndDelete({
    userId,
    transactionId: existing._id,
  }).lean();
  if (linkedContrib) {
    const goal = await SavingsGoal.findOne({ _id: linkedContrib.goalId, userId });
    if (goal) {
      const delta =
        linkedContrib.type === 'withdrawal' ? linkedContrib.amountMinor : -linkedContrib.amountMinor;
      goal.currentAmountMinor = Math.max(0, goal.currentAmountMinor + delta);
      if (goal.status === 'completed' && goal.currentAmountMinor < goal.targetAmountMinor) {
        goal.status = 'active';
      }
      await goal.save();
    }
  }

  if (affectsBudget(existing.type) && existing.categoryId) {
    await evaluateBudgetAlerts(userId, existing.categoryId.toString(), existing.occurredAt);
  }

  return { deleted: true };
}

export async function exportTransactionsCsv(userId, query) {
  const filter = buildFilter(userId, query);
  const items = await Transaction.find(filter).sort({ occurredAt: -1 }).limit(5000).lean();
  const enriched = await enrichTransactions(userId, items);

  const headers = ['Date', 'Title', 'Type', 'Category', 'AmountMinor', 'Currency', 'PaymentMethod', 'Notes'];
  const rows = enriched.map((t) => [
    new Date(t.occurredAt).toISOString().slice(0, 10),
    t.title,
    t.type,
    t.categoryName,
    t.amountMinor,
    t.currency,
    t.paymentMethod,
    t.notes || '',
  ]);

  return buildCsv(headers, rows);
}
