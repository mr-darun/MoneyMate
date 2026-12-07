import PDFDocument from 'pdfkit';
import { buildCsv } from '../../utils/csv.js';
import { getCurrencyDecimals } from '../../utils/money.js';

function formatMinor(amountMinor, currency = 'USD') {
  const decimals = getCurrencyDecimals(currency);
  const major = (Number(amountMinor) || 0) / 10 ** decimals;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(major);
}

export function buildReportCsv(report) {
  const currency = report.meta.currency;
  const rows = [
    ['Section', 'Item', 'Metric / Type', 'Amount', 'Secondary / Pct', 'Notes'],
    ['Report', 'Period', report.meta.label, `${report.meta.startDate} to ${report.meta.endDate}`, currency, report.meta.generatedAt],
    ['Summary', 'Total Income', 'income', formatMinor(report.summary.incomeMinor, currency), `${report.summary.transactionCount} tx`, ''],
    ['Summary', 'Net Expenses', 'expense', formatMinor(report.summary.expenseMinor, currency), '', ''],
    ['Summary', 'Net Savings', 'net', formatMinor(report.summary.netMinor, currency), `${report.summary.savingsRatePct}% rate`, ''],
    ['Summary', 'Total Balance', 'balance', formatMinor(report.summary.totalBalanceMinor, currency), '', ''],
  ];

  for (const m of report.monthlyComparison) {
    rows.push([
      'Monthly Comparison',
      m.label,
      m.periodKey,
      formatMinor(m.incomeMinor, currency),
      formatMinor(m.expenseMinor, currency),
      `Net ${formatMinor(m.netMinor, currency)} (${m.savingsRatePct}%)`,
    ]);
  }

  for (const c of report.categoryBreakdown) {
    rows.push([
      'Expense Category',
      c.name,
      `${c.count} transactions`,
      formatMinor(c.amountMinor, currency),
      `${c.sharePct}%`,
      '',
    ]);
  }

  for (const b of report.budgetUtilization) {
    rows.push([
      'Budget Utilization',
      b.categoryName,
      b.status,
      formatMinor(b.spentMinor, currency),
      formatMinor(b.limitMinor, currency),
      `${b.utilizationPct}%`,
    ]);
  }

  for (const g of report.savingsGoals) {
    rows.push([
      'Savings Goal',
      g.name,
      g.status,
      formatMinor(g.currentAmountMinor, currency),
      formatMinor(g.targetAmountMinor, currency),
      `${g.progressPct}%`,
    ]);
  }

  for (const t of report.recentTransactions) {
    rows.push([
      'Transaction',
      t.title,
      t.type,
      formatMinor(t.amountMinor, currency),
      t.categoryName,
      new Date(t.occurredAt).toISOString().slice(0, 10),
    ]);
  }

  return buildCsv(rows[0], rows.slice(1));
}

export function buildReportPdfBuffer(report) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 48, size: 'A4' });
    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const currency = report.meta.currency;

    // Header
    doc.fontSize(20).fillColor('#059669').text('MoneyMate Financial Report');
    doc
      .fontSize(10)
      .fillColor('#475569')
      .text(`${report.meta.label}  |  ${report.meta.startDate} to ${report.meta.endDate}  |  Currency: ${currency}`);
    doc.moveDown(1);

    // Executive Summary
    doc.fontSize(13).fillColor('#111827').text('Executive Summary');
    doc.moveDown(0.3);
    doc.fontSize(10).fillColor('#1E293B');
    doc.text(`Total Income:   ${formatMinor(report.summary.incomeMinor, currency)}`);
    doc.text(`Net Expenses:   ${formatMinor(report.summary.expenseMinor, currency)}`);
    doc.text(`Net Savings:    ${formatMinor(report.summary.netMinor, currency)} (${report.summary.savingsRatePct}% savings rate)`);
    doc.text(`Total Balance:  ${formatMinor(report.summary.totalBalanceMinor, currency)}`);
    doc.text(`Transactions:   ${report.summary.transactionCount}`);
    doc.moveDown(1);

    // Monthly Comparison
    doc.fontSize(13).fillColor('#111827').text('Monthly Income vs Expense');
    doc.moveDown(0.3);
    doc.fontSize(9.5).fillColor('#334155');
    if (!report.monthlyComparison.length) {
      doc.text('No monthly comparison data in selected range.');
    } else {
      for (const m of report.monthlyComparison) {
        doc.text(
          `${m.label} (${m.periodKey}):  Income ${formatMinor(m.incomeMinor, currency)}  |  Expense ${formatMinor(
            m.expenseMinor,
            currency
          )}  |  Net ${formatMinor(m.netMinor, currency)} (${m.savingsRatePct}%)`
        );
      }
    }
    doc.moveDown(1);

    // Category Breakdown
    doc.fontSize(13).fillColor('#111827').text('Expense Category Breakdown');
    doc.moveDown(0.3);
    doc.fontSize(9.5).fillColor('#334155');
    if (!report.categoryBreakdown.length) {
      doc.text('No categorized expenses recorded in this period.');
    } else {
      for (const c of report.categoryBreakdown) {
        doc.text(`${c.name}: ${formatMinor(c.amountMinor, currency)} (${c.sharePct}% across ${c.count} transactions)`);
      }
    }
    doc.moveDown(1);

    // Budget Utilization
    doc.fontSize(13).fillColor('#111827').text('Budget Utilization');
    doc.moveDown(0.3);
    doc.fontSize(9.5).fillColor('#334155');
    if (!report.budgetUtilization.length) {
      doc.text('No budgets configured for this period.');
    } else {
      for (const b of report.budgetUtilization) {
        doc.text(
          `${b.categoryName}: ${formatMinor(b.spentMinor, currency)} / ${formatMinor(b.limitMinor, currency)} (${b.utilizationPct}% — ${b.status})`
        );
      }
    }
    doc.moveDown(1);

    // Savings Goals
    doc.fontSize(13).fillColor('#111827').text('Savings Goals Progress');
    doc.moveDown(0.3);
    doc.fontSize(9.5).fillColor('#334155');
    if (!report.savingsGoals.length) {
      doc.text('No savings goals created.');
    } else {
      for (const g of report.savingsGoals) {
        doc.text(
          `${g.name}: ${formatMinor(g.currentAmountMinor, currency)} / ${formatMinor(
            g.targetAmountMinor,
            currency
          )} (${g.progressPct}% — ${g.status})`
        );
      }
    }

    doc.end();
  });
}
