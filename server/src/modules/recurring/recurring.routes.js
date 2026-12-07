import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { validate, objectIdSchema } from '../../middleware/validate.js';
import { asyncHandler, sendSuccess, AppError } from '../../utils/http.js';
import { MAX_MONEY_MINOR } from '../../utils/money.js';
import { PAYMENT_METHODS } from '../../constants/defaults.js';
import { RecurringTransaction } from '../../models/RecurringTransaction.js';
import { Category } from '../../models/Category.js';
import { Transaction } from '../../models/Transaction.js';
import { advanceDateByFrequency } from '../../utils/period.js';
import { evaluateBudgetAlerts } from '../budgets/budgets.service.js';
import { emitNotification } from '../notifications/notifications.service.js';

const createRecurringSchema = z
  .object({
    categoryId: objectIdSchema,
    type: z.enum(['income', 'expense']),
    amountMinor: z.number().int().positive().max(MAX_MONEY_MINOR),
    title: z.string().trim().min(1).max(120),
    notes: z.string().trim().max(500).optional(),
    paymentMethod: z.enum(PAYMENT_METHODS).optional().default('other'),
    frequency: z.enum(['daily', 'weekly', 'monthly', 'yearly']),
    startDate: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)),
    endDate: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).nullable().optional(),
  })
  .strict();

const updateRecurringSchema = z
  .object({
    title: z.string().trim().min(1).max(120).optional(),
    amountMinor: z.number().int().positive().max(MAX_MONEY_MINOR).optional(),
    notes: z.string().trim().max(500).optional(),
    paymentMethod: z.enum(PAYMENT_METHODS).optional(),
    frequency: z.enum(['daily', 'weekly', 'monthly', 'yearly']).optional(),
    endDate: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const items = await RecurringTransaction.find({ userId: req.user.id })
      .sort({ nextDueAt: 1 })
      .lean();
    return sendSuccess(res, 200, items);
  })
);

router.post(
  '/',
  validate({ body: createRecurringSchema }),
  asyncHandler(async (req, res) => {
    const cat = await Category.findOne({ _id: req.body.categoryId, userId: req.user.id }).lean();
    if (!cat) throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found');
    if (cat.type !== req.body.type) {
      throw new AppError(422, 'CATEGORY_TYPE_MISMATCH', 'Category type mismatch');
    }

    const startDate = new Date(req.body.startDate);
    const rule = await RecurringTransaction.create({
      userId: req.user.id,
      categoryId: req.body.categoryId,
      type: req.body.type,
      amountMinor: req.body.amountMinor,
      currency: req.user.currency,
      title: req.body.title,
      notes: req.body.notes,
      paymentMethod: req.body.paymentMethod,
      frequency: req.body.frequency,
      startDate,
      nextDueAt: startDate,
      endDate: req.body.endDate ? new Date(req.body.endDate) : null,
    });

    return sendSuccess(res, 201, rule.toJSON());
  })
);

router.patch(
  '/:id',
  validate({ params: z.object({ id: objectIdSchema }), body: updateRecurringSchema }),
  asyncHandler(async (req, res) => {
    const updateDoc = { ...req.body };
    if (req.body.endDate !== undefined) {
      updateDoc.endDate = req.body.endDate ? new Date(req.body.endDate) : null;
    }
    const rule = await RecurringTransaction.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id },
      { $set: updateDoc },
      { new: true, runValidators: true }
    ).lean();
    if (!rule) throw new AppError(404, 'RECURRING_RULE_NOT_FOUND', 'Recurring rule not found');
    return sendSuccess(res, 200, rule);
  })
);

router.delete(
  '/:id',
  validate({ params: z.object({ id: objectIdSchema }) }),
  asyncHandler(async (req, res) => {
    const deleted = await RecurringTransaction.findOneAndDelete({
      _id: req.params.id,
      userId: req.user.id,
    }).lean();
    if (!deleted) throw new AppError(404, 'RECURRING_RULE_NOT_FOUND', 'Recurring rule not found');
    return sendSuccess(res, 200, { deleted: true });
  })
);

router.post(
  '/process-due',
  asyncHandler(async (req, res) => {
    const now = new Date();
    const dueRules = await RecurringTransaction.find({
      userId: req.user.id,
      isActive: true,
      nextDueAt: { $lte: now },
    });

    const createdTransactions = [];
    for (const rule of dueRules) {
      let guard = 0;
      while (rule.isActive && rule.nextDueAt <= now && guard < 24) {
        guard += 1;
        if (rule.endDate && rule.nextDueAt > rule.endDate) {
          rule.isActive = false;
          break;
        }
        const occurredAt = new Date(rule.nextDueAt);
        const tx = await Transaction.create({
          userId: req.user.id,
          categoryId: rule.categoryId,
          recurringRuleId: rule._id,
          type: rule.type,
          amountMinor: rule.amountMinor,
          currency: rule.currency,
          title: rule.title,
          notes: rule.notes,
          occurredAt,
          paymentMethod: rule.paymentMethod,
        });
        createdTransactions.push(tx.toJSON());

        if (rule.type === 'expense') {
          await evaluateBudgetAlerts(req.user.id, rule.categoryId.toString(), occurredAt);
        }

        await emitNotification(req.user.id, {
          type: 'recurring_reminder',
          severity: 'info',
          title: `Recurring ${rule.type} processed`,
          message: `${rule.title} was recorded for ${occurredAt.toISOString().slice(0, 10)}.`,
          relatedEntity: { kind: 'recurring', id: rule._id },
          dedupeKey: `recurring:${rule._id}:${occurredAt.toISOString().slice(0, 10)}`,
        });

        rule.lastGeneratedAt = occurredAt;
        rule.nextDueAt = advanceDateByFrequency(occurredAt, rule.frequency);
        if (rule.endDate && rule.nextDueAt > rule.endDate) {
          rule.isActive = false;
        }
      }
      await rule.save();
    }

    return sendSuccess(res, 200, {
      processedCount: createdTransactions.length,
      transactions: createdTransactions,
    });
  })
);

export default router;
