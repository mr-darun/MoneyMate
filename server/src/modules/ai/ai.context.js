import { buildFinancialReport } from '../analytics/analytics.service.js';
import { listGoals } from '../goals/goals.service.js';
import { getCurrencyDecimals } from '../../utils/money.js';

export function formatCurrency(amountMinor, currency = 'USD') {
  const decimals = getCurrencyDecimals(currency);
  const major = (Number(amountMinor) || 0) / 10 ** decimals;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(major);
}

export function classifyQuestionIntent(prompt = '') {
  const q = prompt.toLowerCase();
  if (/compar|last month|previous month|month over month|vs last/.test(q)) {
    return 'comparison';
  }
  if (/budget|limit|cap|overspend|threshold/.test(q)) {
    return 'budgets';
  }
  if (/goal|save monthly|saving for|target date|milestone/.test(q)) {
    return 'goals';
  }
  if (/largest|biggest|top|category|categories|where.*spend/.test(q)) {
    return 'top_category';
  }
  if (/how much.*spend|spent this month|total spend|expenses/.test(q)) {
    return 'monthly_spend';
  }
  return 'summary';
}

export async function buildUserFinancialContext(userId, user, prompt, periodKey = null) {
  const intent = classifyQuestionIntent(prompt);
  const currency = user.currency || 'USD';

  const [currentReport, previousReport, goals] = await Promise.all([
    buildFinancialReport(userId, user, periodKey ? { periodKey } : { rangeType: 'current_month' }),
    buildFinancialReport(userId, user, { rangeType: 'previous_month' }),
    listGoals(userId),
  ]);

  const cur = currentReport.summary;
  const prev = previousReport.summary;
  const topCategories = currentReport.categoryBreakdown.slice(0, 6);
  const budgets = currentReport.budgetUtilization;
  const nearLimitBudgets = budgets.filter((b) => b.utilizationPct >= 75);
  const activeGoals = goals.filter((g) => g.status === 'active');

  const spendDeltaMinor = cur.expenseMinor - prev.expenseMinor;
  const spendDeltaPct =
    prev.expenseMinor > 0
      ? Math.round(((cur.expenseMinor - prev.expenseMinor) / prev.expenseMinor) * 1000) / 10
      : null;

  // Build focused verified insight cards matched to intent
  const insightCards = buildInsightCards({
    intent,
    currency,
    cur,
    prev,
    spendDeltaMinor,
    spendDeltaPct,
    topCategories,
    budgets,
    nearLimitBudgets,
    activeGoals,
  });

  // PII-minimized, verified numeric snapshot for the AI provider
  const contextSnapshot = {
    period: currentReport.meta.label,
    currency,
    verifiedSummary: {
      totalIncome: formatCurrency(cur.incomeMinor, currency),
      netExpenses: formatCurrency(cur.expenseMinor, currency),
      netSavings: formatCurrency(cur.netMinor, currency),
      savingsRate: `${cur.savingsRatePct}%`,
      totalBalance: formatCurrency(cur.totalBalanceMinor, currency),
      transactionCount: cur.transactionCount,
    },
    previousMonthComparison: {
      previousPeriod: previousReport.meta.label,
      previousIncome: formatCurrency(prev.incomeMinor, currency),
      previousExpenses: formatCurrency(prev.expenseMinor, currency),
      expenseChangeAmount: formatCurrency(Math.abs(spendDeltaMinor), currency),
      expenseChangeDirection:
        spendDeltaMinor > 0 ? 'higher' : spendDeltaMinor < 0 ? 'lower' : 'unchanged',
      expenseChangePct: spendDeltaPct !== null ? `${spendDeltaPct}%` : 'N/A (no prior month expenses)',
    },
    expenseCategories: topCategories.map((c) => ({
      category: c.name,
      spent: formatCurrency(c.amountMinor, currency),
      share: `${c.sharePct}%`,
      transactions: c.count,
    })),
    budgets: budgets.map((b) => ({
      category: b.categoryName,
      spent: formatCurrency(b.spentMinor, currency),
      limit: formatCurrency(b.limitMinor, currency),
      remaining: formatCurrency(b.remainingMinor, currency),
      utilization: `${b.utilizationPct}%`,
      status: b.status,
    })),
    savingsGoals: goals.map((g) => ({
      name: g.name,
      status: g.status,
      saved: formatCurrency(g.currentAmountMinor, currency),
      target: formatCurrency(g.targetAmountMinor, currency),
      remaining: formatCurrency(g.remainingMinor, currency),
      progress: `${g.progressPct}%`,
      requiredMonthlyToHitDeadline:
        g.requiredMonthlyMinor !== null
          ? formatCurrency(g.requiredMonthlyMinor, currency)
          : 'No future deadline set',
    })),
    recentTransactions: currentReport.recentTransactions.slice(0, 10).map((t) => ({
      title: String(t.title || '').slice(0, 60),
      type: t.type,
      category: t.categoryName,
      amount: formatCurrency(t.amountMinor, currency),
      date: new Date(t.occurredAt).toISOString().slice(0, 10),
    })),
  };

  return {
    intent,
    currency,
    currentReport,
    previousReport,
    goals,
    activeGoals,
    topCategories,
    budgets,
    nearLimitBudgets,
    spendDeltaMinor,
    spendDeltaPct,
    insightCards,
    contextSnapshot,
  };
}

function buildInsightCards({
  intent,
  currency,
  cur,
  prev,
  spendDeltaMinor,
  spendDeltaPct,
  topCategories,
  budgets,
  nearLimitBudgets,
  activeGoals,
}) {
  if (intent === 'comparison') {
    return [
      {
        label: 'This Month Spend',
        value: formatCurrency(cur.expenseMinor, currency),
        detail: `${cur.transactionCount} total transactions`,
        tone: 'neutral',
      },
      {
        label: 'Last Month Spend',
        value: formatCurrency(prev.expenseMinor, currency),
        detail: 'Previous billing period',
        tone: 'neutral',
      },
      {
        label: 'Month-over-Month Change',
        value: `${spendDeltaMinor >= 0 ? '+' : '-'}${formatCurrency(Math.abs(spendDeltaMinor), currency)}`,
        detail: spendDeltaPct !== null ? `${spendDeltaPct}% vs last month` : 'No prior baseline',
        tone: spendDeltaMinor > 0 ? 'warning' : 'positive',
      },
    ];
  }

  if (intent === 'budgets') {
    const topBudget = budgets[0];
    return [
      {
        label: 'Budgets Near / Over Limit',
        value: `${nearLimitBudgets.length} of ${budgets.length}`,
        detail: 'At or above 75% utilization',
        tone: nearLimitBudgets.length > 0 ? 'warning' : 'positive',
      },
      ...(topBudget
        ? [
            {
              label: `Highest Usage: ${topBudget.categoryName}`,
              value: `${topBudget.utilizationPct}%`,
              detail: `${formatCurrency(topBudget.spentMinor, currency)} / ${formatCurrency(topBudget.limitMinor, currency)}`,
              tone: topBudget.utilizationPct >= 100 ? 'danger' : topBudget.utilizationPct >= 75 ? 'warning' : 'positive',
            },
          ]
        : []),
    ];
  }

  if (intent === 'goals') {
    const primaryGoal = activeGoals[0];
    return [
      {
        label: 'Active Savings Goals',
        value: String(activeGoals.length),
        detail: 'Goals currently in progress',
        tone: 'neutral',
      },
      ...(primaryGoal
        ? [
            {
              label: primaryGoal.name,
              value: `${primaryGoal.progressPct}%`,
              detail:
                primaryGoal.requiredMonthlyMinor !== null
                  ? `Need ${formatCurrency(primaryGoal.requiredMonthlyMinor, currency)}/mo`
                  : `${formatCurrency(primaryGoal.remainingMinor, currency)} remaining`,
              tone: 'positive',
            },
          ]
        : []),
    ];
  }

  if (intent === 'top_category') {
    const top = topCategories[0];
    return [
      {
        label: 'Largest Expense Category',
        value: top ? top.name : 'None',
        detail: top ? `${formatCurrency(top.amountMinor, currency)} (${top.sharePct}%)` : 'No expenses recorded',
        tone: 'neutral',
      },
      {
        label: 'Total Net Expenses',
        value: formatCurrency(cur.expenseMinor, currency),
        detail: 'Across all categories',
        tone: 'neutral',
      },
    ];
  }

  return [
    {
      label: 'Period Income',
      value: formatCurrency(cur.incomeMinor, currency),
      detail: 'Verified inflows',
      tone: 'positive',
    },
    {
      label: 'Period Net Expenses',
      value: formatCurrency(cur.expenseMinor, currency),
      detail: 'Net of refunds',
      tone: 'neutral',
    },
    {
      label: 'Savings Rate',
      value: `${cur.savingsRatePct}%`,
      detail: `Net ${formatCurrency(cur.netMinor, currency)}`,
      tone: cur.netMinor >= 0 ? 'positive' : 'danger',
    },
  ];
}

export function buildDeterministicFallback(ctx) {
  const {
    intent,
    currency,
    currentReport,
    previousReport,
    topCategories,
    budgets,
    nearLimitBudgets,
    activeGoals,
    spendDeltaMinor,
    spendDeltaPct,
  } = ctx;
  const cur = currentReport.summary;
  const prev = previousReport.summary;

  const facts = [];
  const suggestions = [];

  if (cur.transactionCount === 0 && budgets.length === 0 && activeGoals.length === 0) {
    return [
      '**Verified Financial Facts:**',
      `- No transactions, budgets, or savings goals have been recorded yet for ${currentReport.meta.label}.`,
      '',
      '**Suggested Next Steps:**',
      '- Add your income and expense entries in Transactions, or configure category budgets so MoneyMate can compute personalized insights.',
    ].join('\n');
  }

  if (intent === 'monthly_spend') {
    facts.push(
      `Your net spending for ${currentReport.meta.label} is ${formatCurrency(cur.expenseMinor, currency)} across ${cur.transactionCount} transactions (income: ${formatCurrency(cur.incomeMinor, currency)}, net cashflow: ${formatCurrency(cur.netMinor, currency)}).`
    );
    if (topCategories[0]) {
      facts.push(
        `Your top category is ${topCategories[0].name} at ${formatCurrency(topCategories[0].amountMinor, currency)} (${topCategories[0].sharePct}% of expenses).`
      );
    }
    suggestions.push('Review your largest expense categories to identify optional costs you can trim before month-end.');
  } else if (intent === 'top_category') {
    if (topCategories.length) {
      facts.push(
        `Your largest expense category in ${currentReport.meta.label} is ${topCategories[0].name} at ${formatCurrency(topCategories[0].amountMinor, currency)} (${topCategories[0].sharePct}% of total net expenses).`
      );
      if (topCategories[1]) {
        facts.push(
          `Second largest is ${topCategories[1].name} at ${formatCurrency(topCategories[1].amountMinor, currency)} (${topCategories[1].sharePct}%).`
        );
      }
      suggestions.push(`Consider setting or tightening a monthly budget cap on ${topCategories[0].name} if this share is higher than planned.`);
    } else {
      facts.push(`No categorized expenses are recorded for ${currentReport.meta.label}.`);
    }
  } else if (intent === 'comparison') {
    facts.push(
      `Current period (${currentReport.meta.label}) net expenses: ${formatCurrency(cur.expenseMinor, currency)}. Previous period (${previousReport.meta.label}) net expenses: ${formatCurrency(prev.expenseMinor, currency)}.`
    );
    if (spendDeltaPct !== null) {
      const dir = spendDeltaMinor > 0 ? 'up' : spendDeltaMinor < 0 ? 'down' : 'unchanged';
      facts.push(
        `Spending is ${dir} by ${formatCurrency(Math.abs(spendDeltaMinor), currency)} (${spendDeltaPct}%) compared with last month.`
      );
    } else {
      facts.push('No expenses were recorded in the previous month for a percentage comparison.');
    }
    suggestions.push('Compare category totals in Analytics to pinpoint which category drove the month-over-month change.');
  } else if (intent === 'budgets') {
    if (!budgets.length) {
      facts.push(`No monthly budgets are configured for ${currentReport.meta.label}.`);
      suggestions.push('Create category budgets on the Budgets page to monitor 50%, 75%, 90%, and 100% thresholds.');
    } else if (nearLimitBudgets.length) {
      for (const b of nearLimitBudgets) {
        facts.push(
          `${b.categoryName}: ${formatCurrency(b.spentMinor, currency)} of ${formatCurrency(b.limitMinor, currency)} (${b.utilizationPct}%, ${formatCurrency(Math.max(0, b.remainingMinor), currency)} remaining).`
        );
      }
      suggestions.push('Pause discretionary spending in categories above 75% utilization or reallocate unused budget from lower-spend categories.');
    } else {
      facts.push(`All ${budgets.length} configured budgets are currently below 75% utilization.`);
      suggestions.push('Your current spending pace is well within your configured limits.');
    }
  } else if (intent === 'goals') {
    if (!activeGoals.length) {
      facts.push('You currently have no active savings goals.');
      suggestions.push('Create a savings goal with a target date to calculate the exact monthly savings pace required.');
    } else {
      for (const g of activeGoals) {
        const paceNote =
          g.requiredMonthlyMinor !== null
            ? `requires about ${formatCurrency(g.requiredMonthlyMinor, currency)}/month to reach target on time`
            : 'no future deadline set';
        facts.push(
          `${g.name}: ${formatCurrency(g.currentAmountMinor, currency)} / ${formatCurrency(g.targetAmountMinor, currency)} (${g.progressPct}%, ${formatCurrency(g.remainingMinor, currency)} remaining; ${paceNote}).`
        );
      }
      suggestions.push('Automate a monthly transfer matching your required goal pace right after payday.');
    }
  } else {
    facts.push(
      `For ${currentReport.meta.label}: Income is ${formatCurrency(cur.incomeMinor, currency)}, net expenses are ${formatCurrency(cur.expenseMinor, currency)}, and net savings are ${formatCurrency(cur.netMinor, currency)} (${cur.savingsRatePct}% savings rate).`
    );
    if (topCategories[0]) {
      facts.push(
        `Top spending category: ${topCategories[0].name} (${formatCurrency(topCategories[0].amountMinor, currency)}, ${topCategories[0].sharePct}%).`
      );
    }
    if (nearLimitBudgets.length) {
      facts.push(`${nearLimitBudgets.length} budget(s) are at or above 75% utilization.`);
    }
    if (activeGoals.length) {
      facts.push(`You have ${activeGoals.length} active savings goal(s) in progress.`);
    }
    suggestions.push('Focus on keeping your savings rate positive and reviewing any category approaching its monthly budget cap.');
  }

  return [
    '**Verified Financial Facts:**',
    ...facts.map((f) => `- ${f}`),
    '',
    '**Guidance & Suggestions:**',
    ...suggestions.map((s) => `- ${s}`),
  ].join('\n');
}
