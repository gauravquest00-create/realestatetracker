import * as followUpService from '../services/followUpService.js';
import { sendSuccess } from '../utils/response.js';

export async function list(req, res, next) {
  try {
    return sendSuccess(res, await followUpService.listFollowUps(req.user._id, req.query));
  } catch (err) { return next(err); }
}

export async function getOne(req, res, next) {
  try {
    return sendSuccess(res, await followUpService.getFollowUpDetail(req.user._id, req.params.id));
  } catch (err) { return next(err); }
}

export async function create(req, res, next) {
  try {
    return sendSuccess(res, await followUpService.createFollowUp(req.user._id, req.body), 'Follow-up scheduled', 201);
  } catch (err) { return next(err); }
}

export async function update(req, res, next) {
  try {
    return sendSuccess(res, await followUpService.updateFollowUp(req.user._id, req.params.id, req.body), 'Follow-up updated');
  } catch (err) { return next(err); }
}

export async function remove(req, res, next) {
  try {
    return sendSuccess(res, await followUpService.deleteFollowUp(req.user._id, req.params.id), 'Follow-up deleted');
  } catch (err) { return next(err); }
}
