import { getPerformanceAnalytics } from '../services/performanceService.js';
import { runMondayWeeklyAuditJob } from '../jobs/mondayWeeklyAuditJob.js';
import { sendSuccess } from '../utils/response.js';

export async function analytics(req, res, next) {
  try { return sendSuccess(res, await getPerformanceAnalytics(req.user._id, req.query.range)); } catch (err) { return next(err); }
}

export async function triggerWeeklyAudit(req, res, next) {
  try {
    await runMondayWeeklyAuditJob();
    return sendSuccess(res, { triggered: true }, 'Weekly audit executed');
  } catch (err) { return next(err); }
}
