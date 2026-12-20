import * as dealService from '../services/dealService.js';
import { sendSuccess } from '../utils/response.js';

export async function list(req, res, next) {
  try { return sendSuccess(res, await dealService.listDeals(req.user._id, req.query)); } catch (err) { return next(err); }
}

export async function create(req, res, next) {
  try { return sendSuccess(res, await dealService.createDeal(req.user._id, req.body, req.ip), 'Deal created', 201); } catch (err) { return next(err); }
}

export async function update(req, res, next) {
  try { return sendSuccess(res, await dealService.updateDeal(req.user._id, req.params.id, req.body, req.ip), 'Deal updated'); } catch (err) { return next(err); }
}

export async function remove(req, res, next) {
  try { return sendSuccess(res, await dealService.deleteDeal(req.user._id, req.params.id, req.ip), 'Deal removed'); } catch (err) { return next(err); }
}
