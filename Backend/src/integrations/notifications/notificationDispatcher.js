import { createNotificationIfUnique } from '../../services/notificationService.js';
import { logger } from '../../utils/logger.js';

export async function dispatchNotification(ownerId, payload) {
  try {
    return await createNotificationIfUnique(ownerId, payload);
  } catch (err) {
    logger.error('Failed to dispatch notification', { error: err.message, ownerId });
    return null;
  }
}
