import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler, sendSuccess, AppError } from '../../utils/http.js';
import { User } from '../../models/User.js';
import { SUPPORTED_CURRENCIES } from '../../constants/defaults.js';
import { MAX_MONEY_MINOR } from '../../utils/money.js';

const updateSettingsSchema = z
  .object({
    currency: z.enum(SUPPORTED_CURRENCIES).optional(),
    timezone: z.string().trim().min(1).max(64).optional(),
    monthStartDay: z.number().int().min(1).max(28).optional(),
    monthlyIncomeTargetMinor: z.number().int().min(0).max(MAX_MONEY_MINOR).optional(),
    notificationPreferences: z
      .object({
        budgetAlerts: z.boolean().optional(),
        goalMilestones: z.boolean().optional(),
        recurringReminders: z.boolean().optional(),
      })
      .strict()
      .optional(),
    aiPrivacy: z
      .object({
        saveHistory: z.boolean().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

function pickSettings(user) {
  return {
    currency: user.currency,
    timezone: user.timezone,
    monthStartDay: user.monthStartDay,
    monthlyIncomeTargetMinor: user.monthlyIncomeTargetMinor,
    notificationPreferences: user.notificationPreferences,
    aiPrivacy: user.aiPrivacy || { saveHistory: true },
  };
}

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user.id);
    if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
    return sendSuccess(res, 200, pickSettings(user));
  })
);

router.patch(
  '/',
  validate({ body: updateSettingsSchema }),
  asyncHandler(async (req, res) => {
    const updateDoc = {};
    for (const [k, v] of Object.entries(req.body)) {
      if (k === 'notificationPreferences' && v) {
        for (const [prefKey, prefVal] of Object.entries(v)) {
          updateDoc[`notificationPreferences.${prefKey}`] = prefVal;
        }
      } else if (k === 'aiPrivacy' && v) {
        for (const [privKey, privVal] of Object.entries(v)) {
          updateDoc[`aiPrivacy.${privKey}`] = privVal;
        }
      } else {
        updateDoc[k] = v;
      }
    }
    const user = await User.findByIdAndUpdate(
      req.user.id,
      { $set: updateDoc },
      { new: true, runValidators: true }
    );
    if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
    return sendSuccess(res, 200, pickSettings(user));
  })
);

export default router;
