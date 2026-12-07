import { z } from 'zod';
import { SUPPORTED_CURRENCIES } from '../../constants/defaults.js';
import { MAX_MONEY_MINOR } from '../../utils/money.js';

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    currency: z.enum(SUPPORTED_CURRENCIES).optional(),
    timezone: z.string().trim().min(1).max(64).optional(),
    monthStartDay: z.number().int().min(1).max(28).optional(),
    monthlyIncomeTargetMinor: z.number().int().min(0).max(MAX_MONEY_MINOR).optional(),
  })
  .strict();

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(128),
    newPassword: z
      .string()
      .min(8)
      .max(128)
      .regex(/[a-z]/, 'Must include a lowercase letter')
      .regex(/[A-Z]/, 'Must include an uppercase letter')
      .regex(/\d/, 'Must include a digit')
      .regex(/[^A-Za-z0-9]/, 'Must include a special character'),
  })
  .strict();
