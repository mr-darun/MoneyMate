import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { validate, objectIdSchema } from '../../middleware/validate.js';
import { asyncHandler, sendSuccess } from '../../utils/http.js';
import {
  createTransactionSchema,
  updateTransactionSchema,
  listTransactionsQuerySchema,
} from './transactions.validation.js';
import {
  listTransactions,
  getTransactionSummary,
  getTransactionById,
  createTransaction,
  updateTransaction,
  deleteTransaction,
  exportTransactionsCsv,
} from './transactions.service.js';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  validate({ query: listTransactionsQuerySchema }),
  asyncHandler(async (req, res) => {
    const result = await listTransactions(req.user.id, req.query);
    return sendSuccess(res, 200, result.items, { pagination: result.pagination });
  })
);

router.get(
  '/summary',
  validate({ query: listTransactionsQuerySchema }),
  asyncHandler(async (req, res) => {
    const summary = await getTransactionSummary(req.user.id, req.query);
    return sendSuccess(res, 200, summary);
  })
);

router.get(
  '/export',
  validate({ query: listTransactionsQuerySchema }),
  asyncHandler(async (req, res) => {
    const csv = await exportTransactionsCsv(req.user.id, req.query);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="moneymate-transactions.csv"');
    return res.status(200).send(csv);
  })
);

router.get(
  '/:id',
  validate({ params: z.object({ id: objectIdSchema }) }),
  asyncHandler(async (req, res) => {
    const tx = await getTransactionById(req.user.id, req.params.id);
    return sendSuccess(res, 200, tx);
  })
);

router.post(
  '/',
  validate({ body: createTransactionSchema }),
  asyncHandler(async (req, res) => {
    const tx = await createTransaction(req.user.id, req.body, req.user.currency);
    return sendSuccess(res, 201, tx);
  })
);

router.patch(
  '/:id',
  validate({ params: z.object({ id: objectIdSchema }), body: updateTransactionSchema }),
  asyncHandler(async (req, res) => {
    const tx = await updateTransaction(req.user.id, req.params.id, req.body);
    return sendSuccess(res, 200, tx);
  })
);

router.delete(
  '/:id',
  validate({ params: z.object({ id: objectIdSchema }) }),
  asyncHandler(async (req, res) => {
    const result = await deleteTransaction(req.user.id, req.params.id);
    return sendSuccess(res, 200, result);
  })
);

export default router;
