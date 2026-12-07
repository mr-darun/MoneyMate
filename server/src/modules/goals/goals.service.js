import { SavingsGoal } from '../../models/SavingsGoal.js';
import { GoalContribution } from '../../models/GoalContribution.js';
import { Transaction } from '../../models/Transaction.js';
import { AppError } from '../../utils/http.js';
import { roundPct } from '../../utils/money.js';
import { emitNotification } from '../notifications/notifications.service.js';

function enrichGoal(goal) {
  const remainingMinor = Math.max(0, goal.targetAmountMinor - goal.currentAmountMinor);
  const progressPct = Math.min(100, roundPct(goal.currentAmountMinor, goal.targetAmountMinor));
  let requiredMonthlyMinor = null;

  if (goal.targetDate && remainingMinor > 0) {
    const now = new Date();
    const target = new Date(goal.targetDate);
    const monthsDiff =
      (target.getUTCFullYear() - now.getUTCFullYear()) * 12 +
      (target.getUTCMonth() - now.getUTCMonth());
    if (monthsDiff >= 1) {
      requiredMonthlyMinor = Math.ceil(remainingMinor / monthsDiff);
    } else if (target > now) {
      requiredMonthlyMinor = remainingMinor;
    }
  }

  return {
    ...goal,
    remainingMinor,
    progressPct,
    requiredMonthlyMinor,
  };
}

export async function listGoals(userId, query = {}) {
  const filter = { userId };
  if (query.status) filter.status = query.status;
  const goals = await SavingsGoal.find(filter).sort({ createdAt: -1 }).lean();
  return goals.map(enrichGoal);
}

export async function getGoalById(userId, goalId) {
  const goal = await SavingsGoal.findOne({ _id: goalId, userId }).lean();
  if (!goal) throw new AppError(404, 'GOAL_NOT_FOUND', 'Savings goal not found');
  return enrichGoal(goal);
}

export async function createGoal(userId, payload, userCurrency = 'USD') {
  const goal = await SavingsGoal.create({
    userId,
    name: payload.name,
    targetAmountMinor: payload.targetAmountMinor,
    currency: userCurrency,
    targetDate: payload.targetDate || null,
    priority: payload.priority || 'medium',
    color: payload.color || '#10B981',
    icon: payload.icon || 'piggy-bank',
  });
  return enrichGoal(goal.toJSON());
}

export async function updateGoal(userId, goalId, payload) {
  const goal = await SavingsGoal.findOne({ _id: goalId, userId });
  if (!goal) throw new AppError(404, 'GOAL_NOT_FOUND', 'Savings goal not found');

  Object.assign(goal, payload);
  if (goal.currentAmountMinor >= goal.targetAmountMinor) {
    goal.status = 'completed';
  } else if (goal.status === 'completed' && !payload.status) {
    goal.status = 'active';
  }
  await goal.save();
  return enrichGoal(goal.toJSON());
}

export async function deleteGoal(userId, goalId) {
  const deleted = await SavingsGoal.findOneAndDelete({ _id: goalId, userId }).lean();
  if (!deleted) throw new AppError(404, 'GOAL_NOT_FOUND', 'Savings goal not found');

  await Promise.all([
    GoalContribution.deleteMany({ userId, goalId }),
    Transaction.updateMany({ userId, goalId }, { $set: { goalId: null } }),
  ]);

  return { deleted: true };
}

export async function listGoalContributions(userId, goalId) {
  const goal = await SavingsGoal.findOne({ _id: goalId, userId }).lean();
  if (!goal) throw new AppError(404, 'GOAL_NOT_FOUND', 'Savings goal not found');

  return GoalContribution.find({ userId, goalId }).sort({ occurredAt: -1 }).lean();
}

export async function addGoalContribution(userId, goalId, payload) {
  const goal = await SavingsGoal.findOne({ _id: goalId, userId });
  if (!goal) throw new AppError(404, 'GOAL_NOT_FOUND', 'Savings goal not found');

  const entryType = payload.type || 'contribution';

  if (entryType === 'withdrawal' && payload.amountMinor > goal.currentAmountMinor) {
    throw new AppError(
      422,
      'INSUFFICIENT_GOAL_FUNDS',
      'Withdrawal amount exceeds current saved goal balance'
    );
  }

  let linkedTransactionId = null;
  if (payload.createTransaction) {
    // Recorded as 'transfer' so savings allocations/withdrawals never double-count as expenses or income
    const tx = await Transaction.create({
      userId,
      categoryId: null,
      goalId: goal._id,
      type: 'transfer',
      amountMinor: payload.amountMinor,
      currency: goal.currency,
      title:
        entryType === 'withdrawal'
          ? `Goal Withdrawal: ${goal.name}`
          : `Goal Contribution: ${goal.name}`,
      notes: payload.notes,
      occurredAt: payload.occurredAt || new Date(),
      paymentMethod: 'bank_transfer',
    });
    linkedTransactionId = tx._id;
  }

  const contribution = await GoalContribution.create({
    userId,
    goalId: goal._id,
    transactionId: linkedTransactionId,
    type: entryType,
    amountMinor: payload.amountMinor,
    occurredAt: payload.occurredAt || new Date(),
    notes: payload.notes,
  });

  if (entryType === 'withdrawal') {
    goal.currentAmountMinor = Math.max(0, goal.currentAmountMinor - payload.amountMinor);
    if (goal.status === 'completed' && goal.currentAmountMinor < goal.targetAmountMinor) {
      goal.status = 'active';
    }
  } else {
    goal.currentAmountMinor += payload.amountMinor;
    const pct = roundPct(goal.currentAmountMinor, goal.targetAmountMinor);

    if (goal.currentAmountMinor >= goal.targetAmountMinor) {
      goal.status = 'completed';
    }

    const milestones = [25, 50, 75, 100];
    for (const m of milestones) {
      if (pct >= m && !goal.milestonesNotified.includes(m)) {
        goal.milestonesNotified.push(m);
        await emitNotification(userId, {
          type: m === 100 ? 'goal_completed' : 'goal_milestone',
          severity: m === 100 ? 'success' : 'info',
          title: m === 100 ? `Goal completed: ${goal.name}` : `${goal.name} reached ${m}%`,
          message:
            m === 100
              ? `Congratulations! You reached 100% of your target for ${goal.name}.`
              : `Your savings goal ${goal.name} has crossed ${m}% completion.`,
          relatedEntity: { kind: 'goal', id: goal._id },
          dedupeKey: `goal:${goal._id}:milestone:${m}`,
        });
      }
    }
  }

  await goal.save();
  return {
    goal: enrichGoal(goal.toJSON()),
    contribution: contribution.toJSON(),
  };
}

export async function deleteGoalContribution(userId, goalId, contributionId) {
  const contribution = await GoalContribution.findOneAndDelete({
    _id: contributionId,
    goalId,
    userId,
  }).lean();
  if (!contribution) {
    throw new AppError(404, 'CONTRIBUTION_NOT_FOUND', 'Goal contribution not found');
  }

  if (contribution.transactionId) {
    await Transaction.deleteOne({ _id: contribution.transactionId, userId });
  }

  const goal = await SavingsGoal.findOne({ _id: goalId, userId });
  if (goal) {
    const delta =
      contribution.type === 'withdrawal' ? contribution.amountMinor : -contribution.amountMinor;
    goal.currentAmountMinor = Math.max(0, goal.currentAmountMinor + delta);
    if (goal.status === 'completed' && goal.currentAmountMinor < goal.targetAmountMinor) {
      goal.status = 'active';
    } else if (goal.currentAmountMinor >= goal.targetAmountMinor) {
      goal.status = 'completed';
    }
    await goal.save();
  }

  return { deleted: true, goal: goal ? enrichGoal(goal.toJSON()) : null };
}
