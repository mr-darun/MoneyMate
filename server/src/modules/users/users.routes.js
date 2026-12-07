import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { asyncHandler, sendSuccess } from '../../utils/http.js';
import { updateProfileSchema, changePasswordSchema } from './users.validation.js';
import {
  getUserProfile,
  updateUserProfile,
  changeUserPassword,
  deleteUserAccount,
} from './users.service.js';

const router = Router();
router.use(requireAuth);

router.get(
  '/me',
  asyncHandler(async (req, res) => {
    const user = await getUserProfile(req.user.id);
    return sendSuccess(res, 200, user);
  })
);

router.patch(
  '/me',
  validate({ body: updateProfileSchema }),
  asyncHandler(async (req, res) => {
    const user = await updateUserProfile(req.user.id, req.body);
    return sendSuccess(res, 200, user);
  })
);

router.patch(
  '/me/password',
  validate({ body: changePasswordSchema }),
  asyncHandler(async (req, res) => {
    const result = await changeUserPassword(req.user.id, req.body);
    return sendSuccess(res, 200, result);
  })
);

router.delete(
  '/me',
  asyncHandler(async (req, res) => {
    const result = await deleteUserAccount(req.user.id);
    return sendSuccess(res, 200, result);
  })
);

export default router;
