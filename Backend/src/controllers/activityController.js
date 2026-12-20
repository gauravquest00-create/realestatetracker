import { listActivities } from '../services/activityService.js';
import { sendSuccess } from '../utils/response.js';

export async function list(req, res, next) {
  try { return sendSuccess(res, await listActivities(req.user._id, req.query)); } catch (err) { return next(err); }
}
