import {
  getDayRecap,
  getPerformanceAnalytics,
  getWeeklyReportDetail,
  publishWeeklyReport,
} from '../services/performanceService.js';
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

export async function publishWeek(req, res, next) {
  try {
    const data = await publishWeeklyReport(req.user._id, {
      weekKey: req.params.weekKey || req.body?.weekKey || '',
      weekDate: req.body?.weekDate || '',
      publishMode: 'manual',
      publishNote: req.body?.publishNote || '',
    });
    const message = data.alreadyPublished
      ? 'This weekly report is already published.'
      : `Weekly report published for ${data.report.weekStartKey} to ${data.report.weekEndKey}.`;
    return sendSuccess(res, data, message);
  } catch (err) {
    return next(err);
  }
}

export async function triggerWeeklyAudit(req, res, next) {
  try {
    await runMondayWeeklyAuditJob();
    return sendSuccess(res, { triggered: true }, 'Weekly auto-publish check executed');
  } catch (err) {
    return next(err);
  }
}
