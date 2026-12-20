import * as dailyTrackerService from '../services/dailyTrackerService.js';
import { sendSuccess } from '../utils/response.js';

export async function getByDate(req, res, next) {
  try { return sendSuccess(res, await dailyTrackerService.getDailyReport(req.user._id, req.query.date)); } catch (err) { return next(err); }
}

export async function submit(req, res, next) {
  try { return sendSuccess(res, await dailyTrackerService.submitDailyReport(req.user._id, req.body), 'Daily report submitted'); } catch (err) { return next(err); }
}

export async function history(req, res, next) {
  try { return sendSuccess(res, await dailyTrackerService.listDailyReports(req.user._id, req.query.limit)); } catch (err) { return next(err); }
}
