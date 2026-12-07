import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { validate, objectIdSchema } from '../../middleware/validate.js';
import { asyncHandler, sendSuccess, AppError } from '../../utils/http.js';
import { Category } from '../../models/Category.js';
import { Transaction } from '../../models/Transaction.js';
import { Budget } from '../../models/Budget.js';
import { RecurringTransaction } from '../../models/RecurringTransaction.js';

const createCategorySchema = z
  .object({
    name: z.string().trim().min(1).max(40),
    type: z.enum(['income', 'expense']),
    color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional().default('#6366F1'),
    icon: z.string().trim().min(1).max(32).optional().default('tag'),
  })
  .strict();

const updateCategorySchema = z
  .object({
    name: z.string().trim().min(1).max(40).optional(),
    color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
    icon: z.string().trim().min(1).max(32).optional(),
    isArchived: z.boolean().optional(),
  })
  .strict();

const listQuerySchema = z.object({
  type: z.enum(['income', 'expense']).optional(),
  includeArchived: z.enum(['true', 'false']).optional(),
});

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  validate({ query: listQuerySchema }),
  asyncHandler(async (req, res) => {
    const filter = { userId: req.user.id };
    if (req.query.type) filter.type = req.query.type;
    if (req.query.includeArchived !== 'true') filter.isArchived = false;

    const categories = await Category.find(filter).sort({ type: 1, name: 1 }).lean();
    return sendSuccess(res, 200, categories);
  })
);

router.post(
  '/',
  validate({ body: createCategorySchema }),
  asyncHandler(async (req, res) => {
    const category = await Category.create({
      userId: req.user.id,
      name: req.body.name,
      normalizedName: req.body.name.toLowerCase(),
      type: req.body.type,
      color: req.body.color,
      icon: req.body.icon,
      isDefault: false,
    });
    return sendSuccess(res, 201, category.toJSON());
  })
);

router.patch(
  '/:id',
  validate({ params: z.object({ id: objectIdSchema }), body: updateCategorySchema }),
  asyncHandler(async (req, res) => {
    const updateDoc = { ...req.body };
    if (req.body.name) {
      updateDoc.normalizedName = req.body.name.toLowerCase();
    }
    const category = await Category.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id },
      { $set: updateDoc },
      { new: true, runValidators: true }
    ).lean();
    if (!category) throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found');
    return sendSuccess(res, 200, category);
  })
);

router.delete(
  '/:id',
  validate({ params: z.object({ id: objectIdSchema }) }),
  asyncHandler(async (req, res) => {
    const category = await Category.findOne({ _id: req.params.id, userId: req.user.id }).lean();
    if (!category) throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found');

    const [txCount, budgetCount, recCount] = await Promise.all([
      Transaction.countDocuments({ userId: req.user.id, categoryId: category._id }),
      Budget.countDocuments({ userId: req.user.id, categoryId: category._id }),
      RecurringTransaction.countDocuments({ userId: req.user.id, categoryId: category._id }),
    ]);

    if (txCount > 0 || budgetCount > 0 || recCount > 0) {
      throw new AppError(
        409,
        'CATEGORY_IN_USE',
        'Category is referenced by existing records. Archive it instead.'
      );
    }

    await Category.deleteOne({ _id: category._id, userId: req.user.id });
    return sendSuccess(res, 200, { deleted: true });
  })
);

export default router;
