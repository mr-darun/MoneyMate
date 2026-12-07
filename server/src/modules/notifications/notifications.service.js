import mongoose from 'mongoose';
import { Notification } from '../../models/Notification.js';
import { User } from '../../models/User.js';
import { AppError } from '../../utils/http.js';

export async function emitNotification(userId, payload) {
  const user = await User.findById(userId).select('notificationPreferences').lean();
  if (!user) return null;

  const prefs = user.notificationPreferences || {};
  if (payload.type?.startsWith('budget_') && prefs.budgetAlerts === false) return null;
  if (payload.type?.startsWith('goal_') && prefs.goalMilestones === false) return null;
  if (payload.type === 'recurring_reminder' && prefs.recurringReminders === false) return null;

  try {
    return await Notification.create({
      userId,
      ...payload,
    });
  } catch (err) {
    // Ignore duplicate dedupeKey alerts
    if (err?.code === 11000) return null;
    throw err;
  }
}

export async function listNotifications(userId, { unreadOnly = false, page = 1, limit = 20 } = {}) {
  const filter = { userId: new mongoose.Types.ObjectId(userId) };
  if (unreadOnly) filter.isRead = false;

  const skip = (page - 1) * limit;
  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ userId, isRead: false }),
  ]);

  return {
    items,
    unreadCount,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function markNotificationRead(userId, notificationId) {
  const doc = await Notification.findOneAndUpdate(
    { _id: notificationId, userId },
    { $set: { isRead: true, readAt: new Date() } },
    { new: true }
  ).lean();
  if (!doc) throw new AppError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found');
  return doc;
}

export async function markAllNotificationsRead(userId) {
  const res = await Notification.updateMany(
    { userId, isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );
  return { modifiedCount: res.modifiedCount };
}

export async function deleteNotification(userId, notificationId) {
  const doc = await Notification.findOneAndDelete({ _id: notificationId, userId }).lean();
  if (!doc) throw new AppError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found');
  return { deleted: true };
}
