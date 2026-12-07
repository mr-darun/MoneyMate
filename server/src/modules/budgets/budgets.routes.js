import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { validate, objectIdSchema } from '../../middleware/validate.js';
import { asyncHandler, sendSuccess } from '../../utils/http.js';
import { MAX_MONEY_MINOR } from '../../utils/money.js';
import { getCurrentPeriodKey } from '../../utils/period.js';
import {
  listBudgets,
  createBudget,
  updateBudget,
  deleteBudget,
  copyPreviousBudgets,
} from './budgets.service.js';

const periodKeySchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Must match YYYY-MM');

const createBudgetSchema = z
  .object({
    categoryId: objectIdSchema,
    periodKey: periodKeySchema,
    limitMinor: z.number().int().positive().max(MAX_MONEY_MINOR),
    alertThresholdPct: z.number().int().min(50).max(100).optional(),
    notes: z.string().trim().max(250).optional(),
  })
  .strict();

const updateBudgetSchema = z
  .object({
    limitMinor: z.number().int().positive().max(MAX_MONEY_MINOR).optional(),
    alertThresholdPct: z.number().int().min(50).max(100).optional(),
    notes: z.string().trim().max(250).optional(),
  })
  .strict();

const copyPreviousSchema = z
  .object({
    fromPeriodKey: periodKeySchema,
    toPeriodKey: periodKeySchema,
  })
  .strict();

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  validate({ query: z.object({ periodKey: periodKeySchema.optional() }) }),
  asyncHandler(async (req, res) => {
    const periodKey = req.query.periodKey || getCurrentPeriodKey(req.user.monthStartDay);
    const items = await listBudgets(req.user.id, periodKey, req.user.monthStartDay);
    return sendSuccess(res, 200, items);
  })
);

router.post(
  '/',
  validate({ body: createBudgetSchema }),
  asyncHandler(async (req, res) => {
    const budget = await createBudget(req.user.id, req.body, req.user.monthStartDay);
    return sendSuccess(res, 201, budget);
  })
);

router.post(
  '/copy-previous',
  validate({ body: copyPreviousSchema }),
  asyncHandler(async (req, res) => {
    const result = await copyPreviousBudgets(
      req.user.id,
      req.body.fromPeriodKey,
      req.body.toPeriodKey
    );
    return sendSuccess(res, 200, result);
  })
);

router.patch(
  '/:id',
  validate({ params: z.object({ id: objectIdSchema }), body: updateBudgetSchema }),
  asyncHandler(async (req, res) => {
    const budget = await updateBudget(req.user.id, req.params.id, req.body, req.user.monthStartDay);
    return sendSuccess(res, 200, budget);
  })
);

router.delete(
  '/:id',
  validate({ params: z.object({ id: objectIdSchema }) }),
  asyncHandler(async (req, res) => {
    const result = await deleteBudget(req.user.id, req.params.id);
    return sendSuccess(res, 200, result);
  })
);

export default router;
