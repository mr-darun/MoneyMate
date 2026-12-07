import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { validate, objectIdSchema } from '../../middleware/validate.js';
import { asyncHandler, sendSuccess } from '../../utils/http.js';
import { MAX_MONEY_MINOR } from '../../utils/money.js';
import {
  listGoals,
  getGoalById,
  createGoal,
  updateGoal,
  deleteGoal,
  listGoalContributions,
  addGoalContribution,
  deleteGoalContribution,
} from './goals.service.js';

const createGoalSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    targetAmountMinor: z.number().int().positive().max(MAX_MONEY_MINOR),
    targetDate: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).nullable().optional(),
    priority: z.enum(['low', 'medium', 'high']).optional().default('medium'),
    color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
    icon: z.string().trim().min(1).max(32).optional(),
  })
  .strict();

const updateGoalSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    targetAmountMinor: z.number().int().positive().max(MAX_MONEY_MINOR).optional(),
    targetDate: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).nullable().optional(),
    priority: z.enum(['low', 'medium', 'high']).optional(),
    status: z.enum(['active', 'completed', 'paused']).optional(),
    color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
    icon: z.string().trim().min(1).max(32).optional(),
  })
  .strict();

const contributionSchema = z
  .object({
    type: z.enum(['contribution', 'withdrawal']).optional().default('contribution'),
    amountMinor: z.number().int().positive().max(MAX_MONEY_MINOR),
    occurredAt: z.string().datetime({ offset: true }).optional(),
    notes: z.string().trim().max(300).optional(),
    createTransaction: z.boolean().optional().default(false),
  })
  .strict();

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  validate({ query: z.object({ status: z.enum(['active', 'completed', 'paused']).optional() }) }),
  asyncHandler(async (req, res) => {
    const goals = await listGoals(req.user.id, req.query);
    return sendSuccess(res, 200, goals);
  })
);

router.get(
  '/:id',
  validate({ params: z.object({ id: objectIdSchema }) }),
  asyncHandler(async (req, res) => {
    const goal = await getGoalById(req.user.id, req.params.id);
    return sendSuccess(res, 200, goal);
  })
);

router.post(
  '/',
  validate({ body: createGoalSchema }),
  asyncHandler(async (req, res) => {
    const goal = await createGoal(req.user.id, req.body, req.user.currency);
    return sendSuccess(res, 201, goal);
  })
);

router.patch(
  '/:id',
  validate({ params: z.object({ id: objectIdSchema }), body: updateGoalSchema }),
  asyncHandler(async (req, res) => {
    const goal = await updateGoal(req.user.id, req.params.id, req.body);
    return sendSuccess(res, 200, goal);
  })
);

router.delete(
  '/:id',
  validate({ params: z.object({ id: objectIdSchema }) }),
  asyncHandler(async (req, res) => {
    const result = await deleteGoal(req.user.id, req.params.id);
    return sendSuccess(res, 200, result);
  })
);

// Module 7: Goal Contributions & Withdrawals
router.get(
  '/:id/contributions',
  validate({ params: z.object({ id: objectIdSchema }) }),
  asyncHandler(async (req, res) => {
    const items = await listGoalContributions(req.user.id, req.params.id);
    return sendSuccess(res, 200, items);
  })
);

const handleAddContribution = asyncHandler(async (req, res) => {
  const result = await addGoalContribution(req.user.id, req.params.id, req.body);
  return sendSuccess(res, 201, result);
});

router.post(
  '/:id/contributions',
  validate({ params: z.object({ id: objectIdSchema }), body: contributionSchema }),
  handleAddContribution
);

router.post(
  '/:id/contribute',
  validate({ params: z.object({ id: objectIdSchema }), body: contributionSchema }),
  handleAddContribution
);

router.delete(
  '/:id/contributions/:contributionId',
  validate({ params: z.object({ id: objectIdSchema, contributionId: objectIdSchema }) }),
  asyncHandler(async (req, res) => {
    const result = await deleteGoalContribution(
      req.user.id,
      req.params.id,
      req.params.contributionId
    );
    return sendSuccess(res, 200, result);
  })
);

export default router;
