import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../../middleware/auth.js';
import { validate, objectIdSchema } from '../../middleware/validate.js';
import { asyncHandler, sendSuccess } from '../../utils/http.js';
import {
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
} from './notifications.service.js';

const listQuerySchema = z.object({
  unreadOnly: z.enum(['true', 'false']).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  validate({ query: listQuerySchema }),
  asyncHandler(async (req, res) => {
    const result = await listNotifications(req.user.id, {
      unreadOnly: req.query.unreadOnly === 'true',
      page: req.query.page,
      limit: req.query.limit,
    });
    return sendSuccess(res, 200, result.items, {
      unreadCount: result.unreadCount,
      pagination: result.pagination,
    });
  })
);

router.patch(
  '/read-all',
  asyncHandler(async (req, res) => {
    const result = await markAllNotificationsRead(req.user.id);
    return sendSuccess(res, 200, result);
  })
);

router.patch(
  '/:id/read',
  validate({ params: z.object({ id: objectIdSchema }) }),
  asyncHandler(async (req, res) => {
    const item = await markNotificationRead(req.user.id, req.params.id);
    return sendSuccess(res, 200, item);
  })
);

router.delete(
  '/:id',
  validate({ params: z.object({ id: objectIdSchema }) }),
  asyncHandler(async (req, res) => {
    const result = await deleteNotification(req.user.id, req.params.id);
    return sendSuccess(res, 200, result);
  })
);

export default router;
