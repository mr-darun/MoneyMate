import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validate, objectIdSchema } from '../../middleware/validate.js';
import { asyncHandler, sendSuccess, AppError } from '../../utils/http.js';
import { User } from '../../models/User.js';
import { RefreshToken } from '../../models/RefreshToken.js';
import { Transaction } from '../../models/Transaction.js';
import { Budget } from '../../models/Budget.js';
import { SavingsGoal } from '../../models/SavingsGoal.js';

const listUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  role: z.enum(['user', 'admin']).optional(),
  isActive: z.enum(['true', 'false']).optional(),
  search: z.string().trim().max(80).optional(),
});

const router = Router();
router.use(requireAuth, requireRole('admin'));

router.get(
  '/stats',
  asyncHandler(async (_req, res) => {
    const [totalUsers, activeUsers, totalTransactions, totalBudgets, totalGoals] =
      await Promise.all([
        User.countDocuments({}),
        User.countDocuments({ isActive: true }),
        Transaction.countDocuments({}),
        Budget.countDocuments({}),
        SavingsGoal.countDocuments({}),
      ]);

    return sendSuccess(res, 200, {
      totalUsers,
      activeUsers,
      totalTransactions,
      totalBudgets,
      totalGoals,
    });
  })
);

router.get(
  '/users',
  validate({ query: listUsersQuerySchema }),
  asyncHandler(async (req, res) => {
    const filter = {};
    if (req.query.role) filter.role = req.query.role;
    if (req.query.isActive !== undefined) filter.isActive = req.query.isActive === 'true';
    if (req.query.search) {
      const escaped = req.query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [{ name: regex }, { email: regex }];
    }

    const skip = (req.query.page - 1) * req.query.limit;
    const [users, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(req.query.limit).lean(),
      User.countDocuments(filter),
    ]);

    return sendSuccess(res, 200, users, {
      pagination: {
        page: req.query.page,
        limit: req.query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / req.query.limit)),
      },
    });
  })
);

router.patch(
  '/users/:id/status',
  validate({
    params: z.object({ id: objectIdSchema }),
    body: z.object({ isActive: z.boolean() }).strict(),
  }),
  asyncHandler(async (req, res) => {
    if (req.params.id === req.user.id && req.body.isActive === false) {
      throw new AppError(400, 'SELF_DEACTIVATION_FORBIDDEN', 'Admins cannot deactivate themselves');
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { $set: { isActive: req.body.isActive } },
      { new: true }
    );
    if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');

    if (!req.body.isActive) {
      await RefreshToken.updateMany(
        { userId: user._id, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
    }

    return sendSuccess(res, 200, user.toJSON());
  })
);

router.patch(
  '/users/:id/role',
  validate({
    params: z.object({ id: objectIdSchema }),
    body: z.object({ role: z.enum(['user', 'admin']) }).strict(),
  }),
  asyncHandler(async (req, res) => {
    if (req.params.id === req.user.id && req.body.role !== 'admin') {
      throw new AppError(400, 'SELF_DEMOTION_FORBIDDEN', 'Admins cannot demote themselves');
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { $set: { role: req.body.role } },
      { new: true }
    );
    if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');

    return sendSuccess(res, 200, user.toJSON());
  })
);

export default router;
