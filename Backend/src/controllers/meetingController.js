import * as meetingService from '../services/meetingService.js';
import { sendSuccess } from '../utils/response.js';

export async function list(req, res, next) {
  try { return sendSuccess(res, await meetingService.listMeetings(req.user._id, req.query)); } catch (err) { return next(err); }
}

export async function create(req, res, next) {
  try { return sendSuccess(res, await meetingService.createMeeting(req.user._id, req.body), 'Meeting scheduled', 201); } catch (err) { return next(err); }
}

export async function update(req, res, next) {
  try { return sendSuccess(res, await meetingService.updateMeeting(req.user._id, req.params.id, req.body), 'Meeting updated'); } catch (err) { return next(err); }
}

export async function remove(req, res, next) {
  try { return sendSuccess(res, await meetingService.deleteMeeting(req.user._id, req.params.id), 'Meeting deleted'); } catch (err) { return next(err); }
}
