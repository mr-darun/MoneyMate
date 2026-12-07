import bcrypt from 'bcrypt';
import { getEnv } from '../../config/env.js';
import { User } from '../../models/User.js';
import { RefreshToken } from '../../models/RefreshToken.js';
import { Category } from '../../models/Category.js';
import { Transaction } from '../../models/Transaction.js';
import { Budget } from '../../models/Budget.js';
import { SavingsGoal } from '../../models/SavingsGoal.js';
import { GoalContribution } from '../../models/GoalContribution.js';
import { RecurringTransaction } from '../../models/RecurringTransaction.js';
import { Notification } from '../../models/Notification.js';
import { AppError } from '../../utils/http.js';

export async function getUserProfile(userId) {
  const user = await User.findById(userId);
  if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
  return user.toJSON();
}

export async function updateUserProfile(userId, updates) {
  const user = await User.findByIdAndUpdate(userId, { $set: updates }, { new: true, runValidators: true });
  if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
  return user.toJSON();
}

export async function changeUserPassword(userId, { currentPassword, newPassword }) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');

  const matches = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!matches) {
    throw new AppError(401, 'INVALID_PASSWORD', 'Current password is incorrect');
  }

  user.passwordHash = await bcrypt.hash(newPassword, getEnv().bcryptRounds);
  await user.save();

  // Revoke all refresh sessions on password change
  await RefreshToken.updateMany({ userId, revokedAt: null }, { $set: { revokedAt: new Date() } });
  return { updated: true };
}

export async function deleteUserAccount(userId) {
  const user = await User.findById(userId);
  if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');

  await Promise.all([
    RefreshToken.deleteMany({ userId }),
    Transaction.deleteMany({ userId }),
    Budget.deleteMany({ userId }),
    GoalContribution.deleteMany({ userId }),
    SavingsGoal.deleteMany({ userId }),
    RecurringTransaction.deleteMany({ userId }),
    Notification.deleteMany({ userId }),
    Category.deleteMany({ userId }),
    User.deleteOne({ _id: userId }),
  ]);

  return { deleted: true };
}
