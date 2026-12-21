import { getDayRecap, getPerformanceAnalytics, getWeeklyReportDetail } from '../services/performanceService.js';
import { runMondayWeeklyAuditJob } from '../jobs/mondayWeeklyAuditJob.js';
import { sendSuccess } from '../utils/response.js';

export async function analytics(req, res, next) {
  try {
    const data = await getPerformanceAnalytics(req.user._id, {
      range: req.query.range,
      cycle: req.query.cycle,
      weekDate: req.query.weekDate,
    });
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function dayRecap(req, res, next) {
  try {
    const data = await getDayRecap(req.user._id, req.query.date);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function weekDetail(req, res, next) {
  try {
    const data = await getWeeklyReportDetail(req.user._id, req.params.weekKey);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function triggerWeeklyAudit(req, res, next) {
  try {
    await runMondayWeeklyAuditJob();
    return sendSuccess(res, { triggered: true }, 'Weekly audit executed');
  } catch (err) {
    return next(err);
  }
}
