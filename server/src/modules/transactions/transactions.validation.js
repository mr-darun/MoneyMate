import { z } from 'zod';
import { PAYMENT_METHODS, SUPPORTED_CURRENCIES } from '../../constants/defaults.js';
import { MAX_MONEY_MINOR } from '../../utils/money.js';
import { objectIdSchema } from '../../middleware/validate.js';

const tagSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_-]{1,24}$/, 'Tags may contain a-z, 0-9, _ and - (max 24 chars)');

const occurredAtSchema = z
  .string()
  .datetime({ offset: true })
  .or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/))
  .transform((v) => new Date(v))
  .refine((d) => !Number.isNaN(d.getTime()), 'Invalid date')
  .refine(
    (d) => d >= new Date('1970-01-01T00:00:00Z') && d <= new Date(Date.now() + 366 * 86400 * 1000),
    'Transaction date is out of allowed range'
  );

export const createTransactionSchema = z
  .object({
    type: z.enum(['income', 'expense', 'transfer', 'refund']),
    amountMinor: z.number().int().positive().max(MAX_MONEY_MINOR),
    currency: z.enum(SUPPORTED_CURRENCIES).optional(),
    categoryId: objectIdSchema.nullable().optional(),
    goalId: objectIdSchema.nullable().optional(),
    title: z.string().trim().min(1).max(120),
    notes: z.string().trim().max(500).optional(),
    occurredAt: occurredAtSchema,
    paymentMethod: z.enum(PAYMENT_METHODS).optional().default('other'),
    tags: z.array(tagSchema).max(8).optional().default([]),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.type !== 'transfer' && !data.categoryId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['categoryId'],
        message: `categoryId is required for ${data.type} transactions`,
      });
    }
  });

export const updateTransactionSchema = z
  .object({
    type: z.enum(['income', 'expense', 'transfer', 'refund']).optional(),
    amountMinor: z.number().int().positive().max(MAX_MONEY_MINOR).optional(),
    categoryId: objectIdSchema.nullable().optional(),
    title: z.string().trim().min(1).max(120).optional(),
    notes: z.string().trim().max(500).optional(),
    occurredAt: occurredAtSchema.optional(),
    paymentMethod: z.enum(PAYMENT_METHODS).optional(),
    tags: z.array(tagSchema).max(8).optional(),
  })
  .strict();

export const listTransactionsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  type: z.enum(['income', 'expense', 'transfer', 'refund']).optional(),
  categoryId: objectIdSchema.optional(),
  goalId: objectIdSchema.optional(),
  paymentMethod: z.enum(PAYMENT_METHODS).optional(),
  search: z.string().trim().max(100).optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  sort: z
    .enum(['-occurredAt', 'occurredAt', '-amountMinor', 'amountMinor', 'title', '-title'])
    .optional()
    .default('-occurredAt'),
});
