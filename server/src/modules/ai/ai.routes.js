import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { aiLimiter } from '../../middleware/rateLimiter.js';
import { validate, objectIdSchema } from '../../middleware/validate.js';
import { asyncHandler, sendSuccess } from '../../utils/http.js';
import {
  listAiThreads,
  createAiThread,
  getAiThread,
  deleteAiThread,
  clearAllAiThreads,
  getDashboardInsight,
  sendAiMessage,
} from './ai.service.js';

const periodKeySchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);

const sendMessageSchema = z
  .object({
    prompt: z.string().trim().min(1, 'Question cannot be empty').max(2000, 'Question is too long (max 2000 characters)'),
    periodKey: periodKeySchema.optional(),
  })
  .strict();

const router = Router();
router.use(requireAuth);

router.get(
  '/insight',
  validate({ query: z.object({ periodKey: periodKeySchema.optional() }) }),
  asyncHandler(async (req, res) => {
    const insight = await getDashboardInsight(req.user.id, req.user, req.query.periodKey);
    return sendSuccess(res, 200, insight);
  })
);

router.get(
  '/threads',
  asyncHandler(async (req, res) => {
    const threads = await listAiThreads(req.user.id);
    return sendSuccess(res, 200, threads);
  })
);

router.post(
  '/threads',
  validate({ body: z.object({ title: z.string().trim().min(1).max(100).optional() }).strict() }),
  asyncHandler(async (req, res) => {
    const thread = await createAiThread(req.user.id, req.body.title);
    return sendSuccess(res, 201, thread);
  })
);

router.delete(
  '/threads',
  asyncHandler(async (req, res) => {
    const result = await clearAllAiThreads(req.user.id);
    return sendSuccess(res, 200, result);
  })
);

router.get(
  '/threads/:threadId',
  validate({ params: z.object({ threadId: objectIdSchema }) }),
  asyncHandler(async (req, res) => {
    const thread = await getAiThread(req.user.id, req.params.threadId);
    return sendSuccess(res, 200, thread);
  })
);

router.post(
  '/threads/:threadId/messages',
  aiLimiter,
  validate({ params: z.object({ threadId: objectIdSchema }), body: sendMessageSchema }),
  asyncHandler(async (req, res) => {
    const result = await sendAiMessage(req.user.id, req.user, {
      threadId: req.params.threadId,
      prompt: req.body.prompt,
      periodKey: req.body.periodKey,
    });
    return sendSuccess(res, 200, result);
  })
);

router.post(
  '/ask',
  aiLimiter,
  validate({ body: sendMessageSchema }),
  asyncHandler(async (req, res) => {
    const result = await sendAiMessage(req.user.id, req.user, {
      threadId: null,
      prompt: req.body.prompt,
      periodKey: req.body.periodKey,
    });
    return sendSuccess(res, 200, result);
  })
);

router.delete(
  '/threads/:threadId',
  validate({ params: z.object({ threadId: objectIdSchema }) }),
  asyncHandler(async (req, res) => {
    const result = await deleteAiThread(req.user.id, req.params.threadId);
    return sendSuccess(res, 200, result);
  })
);

export default router;
