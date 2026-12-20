import * as leadService from '../services/leadService.js';
import { sendSuccess } from '../utils/response.js';

export async function list(req, res, next) {
  try {
    const data = await leadService.listLeads(req.user._id, req.query);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function getOne(req, res, next) {
  try {
    const data = await leadService.getLeadDetail(req.user._id, req.params.id);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function update(req, res, next) {
  try {
    const data = await leadService.updateLead(req.user._id, req.params.id, req.body, req.ip);
    return sendSuccess(res, data, 'Lead updated');
  } catch (err) {
    return next(err);
  }
}

export async function scheduleStage(req, res, next) {
  try {
    const data = await leadService.scheduleLeadStage(req.user._id, req.params.id, req.body, req.ip);
    return sendSuccess(res, data, `Scheduled & moved lead to ${req.body.targetStatus}`, 201);
  } catch (err) {
    return next(err);
  }
}

export async function addNote(req, res, next) {
  try {
    const data = await leadService.addLeadNote(req.user._id, req.params.id, req.body.note);
    return sendSuccess(res, data, 'Note added', 201);
  } catch (err) {
    return next(err);
  }
}
