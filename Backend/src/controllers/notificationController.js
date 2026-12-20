import * as notificationService from '../services/notificationService.js';
import { sendSuccess } from '../utils/response.js';

export async function list(req, res, next) {
  try { return sendSuccess(res, await notificationService.listNotifications(req.user._id)); } catch (err) { return next(err); }
}

export async function markRead(req, res, next) {
  try { return sendSuccess(res, await notificationService.markNotificationRead(req.user._id, req.params.id)); } catch (err) { return next(err); }
}

export async function markAllRead(req, res, next) {
  try { return sendSuccess(res, await notificationService.markAllNotificationsRead(req.user._id)); } catch (err) { return next(err); }
}
