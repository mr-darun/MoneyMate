import { z } from 'zod';
import { SUPPORTED_CURRENCIES } from '../../constants/defaults.js';

const strongPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters')
  .regex(/[a-z]/, 'Password must include a lowercase letter')
  .regex(/[A-Z]/, 'Password must include an uppercase letter')
  .regex(/\d/, 'Password must include a digit')
  .regex(/[^A-Za-z0-9]/, 'Password must include a special character');

export const registerSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().email().toLowerCase(),
    password: strongPasswordSchema,
    currency: z.enum(SUPPORTED_CURRENCIES).optional().default('USD'),
    timezone: z.string().trim().min(1).max(64).optional().default('UTC'),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z.string().trim().email().toLowerCase(),
    password: z.string().min(1, 'Password is required').max(128),
  })
  .strict();
