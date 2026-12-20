import * as siteVisitService from '../services/siteVisitService.js';
import { sendSuccess } from '../utils/response.js';

export async function list(req, res, next) {
  try { return sendSuccess(res, await siteVisitService.listSiteVisits(req.user._id, req.query)); } catch (err) { return next(err); }
}

export async function getOne(req, res, next) {
  try { return sendSuccess(res, await siteVisitService.getSiteVisitDetail(req.user._id, req.params.id)); } catch (err) { return next(err); }
}

export async function create(req, res, next) {
  try { return sendSuccess(res, await siteVisitService.createSiteVisit(req.user._id, req.body), 'Site visit scheduled', 201); } catch (err) { return next(err); }
}

export async function update(req, res, next) {
  try { return sendSuccess(res, await siteVisitService.updateSiteVisit(req.user._id, req.params.id, req.body), 'Site visit updated'); } catch (err) { return next(err); }
}

export async function remove(req, res, next) {
  try { return sendSuccess(res, await siteVisitService.deleteSiteVisit(req.user._id, req.params.id), 'Site visit deleted'); } catch (err) { return next(err); }
}
