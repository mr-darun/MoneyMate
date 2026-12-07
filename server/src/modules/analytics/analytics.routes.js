import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler, sendSuccess } from '../../utils/http.js';
import {
  resolveAnalyticsRange,
  buildFinancialReport,
  getCashflowSeries,
  getCategoryBreakdown,
  getSpendingPaceSeries,
  shiftPeriodKey,
} from './analytics.service.js';
import { buildReportCsv, buildReportPdfBuffer } from './analytics.export.js';

const periodKeySchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

const analyticsFilterSchema = z.object({
  rangeType: z.enum(['current_month', 'previous_month', 'custom', 'yearly']).optional(),
  periodKey: periodKeySchema.optional(),
  year: z.coerce.number().int().min(1970).max(2100).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  months: z.coerce.number().int().min(1).max(24).optional(),
  type: z.enum(['income', 'expense']).optional(),
});

const exportQuerySchema = analyticsFilterSchema.extend({
  format: z.enum(['csv', 'pdf']).optional().default('csv'),
});

const router = Router();
router.use(requireAuth);

router.get(
  '/report',
  validate({ query: analyticsFilterSchema }),
  asyncHandler(async (req, res) => {
    const report = await buildFinancialReport(req.user.id, req.user, req.query);
    return sendSuccess(res, 200, report);
  })
);

router.get(
  '/export',
  validate({ query: exportQuerySchema }),
  asyncHandler(async (req, res) => {
    const report = await buildFinancialReport(req.user.id, req.user, req.query);
    const slug = `${report.meta.rangeType}-${report.meta.startDate}-to-${report.meta.endDate}`;

    if (req.query.format === 'pdf') {
      const pdfBuffer = await buildReportPdfBuffer(report);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="moneymate-report-${slug}.pdf"`);
      return res.status(200).send(pdfBuffer);
    }

    const csv = buildReportCsv(report);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="moneymate-report-${slug}.csv"`);
    return res.status(200).send(csv);
  })
);

router.get(
  '/overview',
  validate({ query: analyticsFilterSchema }),
  asyncHandler(async (req, res) => {
    const report = await buildFinancialReport(req.user.id, req.user, req.query);
    return sendSuccess(res, 200, {
      periodKey: report.meta.periodKey,
      ...report.summary,
    });
  })
);

router.get(
  '/cashflow',
  validate({ query: analyticsFilterSchema }),
  asyncHandler(async (req, res) => {
    const monthStartDay = req.user.monthStartDay || 1;
    const range = resolveAnalyticsRange(req.query, monthStartDay);
    const comparisonCount = req.query.months || 6;
    const keys =
      range.rangeType === 'yearly' || range.rangeType === 'custom'
        ? range.periodKeys
        : Array.from({ length: comparisonCount }, (_, idx) =>
            shiftPeriodKey(range.periodKey, idx - (comparisonCount - 1))
          );
    const series = await getCashflowSeries(req.user.id, keys, monthStartDay);
    return sendSuccess(res, 200, series);
  })
);

router.get(
  '/category-breakdown',
  validate({ query: analyticsFilterSchema }),
  asyncHandler(async (req, res) => {
    const range = resolveAnalyticsRange(req.query, req.user.monthStartDay || 1);
    const breakdown = await getCategoryBreakdown(req.user.id, range, req.query.type || 'expense');
    return sendSuccess(res, 200, breakdown);
  })
);

router.get(
  '/spending-pace',
  validate({ query: analyticsFilterSchema }),
  asyncHandler(async (req, res) => {
    const range = resolveAnalyticsRange(req.query, req.user.monthStartDay || 1);
    const pace = await getSpendingPaceSeries(req.user.id, range);
    return sendSuccess(res, 200, pace);
  })
);

export default router;
