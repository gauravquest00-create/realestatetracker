import { getDashboardSummary } from '../services/dashboardService.js';
import { sendSuccess } from '../utils/response.js';

export async function getSummary(req, res, next) {
  try {
    const data = await getDashboardSummary(req.user._id);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}
