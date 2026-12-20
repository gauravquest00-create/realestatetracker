import Notification from '../models/Notification.js';

export async function createNotificationIfUnique(ownerId, payload) {
  if (payload.dedupeKey) {
    const exists = await Notification.findOne({ owner: ownerId, dedupeKey: payload.dedupeKey }).lean();
    if (exists) return exists;
  }
  return Notification.create({ owner: ownerId, ...payload });
}

export async function listNotifications(ownerId, limit = 25) {
  const [items, unreadCount] = await Promise.all([
    Notification.find({ owner: ownerId, status: 'active' }).sort({ createdAt: -1 }).limit(limit).lean(),
    Notification.countDocuments({ owner: ownerId, status: 'active', read: false }),
  ]);
  return { items, unreadCount };
}

export async function markNotificationRead(ownerId, id) {
  return Notification.findOneAndUpdate(
    { owner: ownerId, _id: id },
    { $set: { read: true, readAt: new Date() } },
    { new: true }
  );
}

export async function markAllNotificationsRead(ownerId) {
  await Notification.updateMany({ owner: ownerId, read: false }, { $set: { read: true, readAt: new Date() } });
  return { updated: true };
}
