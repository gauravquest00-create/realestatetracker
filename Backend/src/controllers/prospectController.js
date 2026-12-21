import * as prospectService from '../services/prospectService.js';
import { sendSuccess } from '../utils/response.js';

export async function list(req, res, next) {
  try {
    const data = await prospectService.listProspects(req.user._id, req.query);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function create(req, res, next) {
  try {
    const allowDuplicate = Boolean(req.body.allowDuplicate);
    const data = await prospectService.createProspect(req.user._id, req.body, {
      allowDuplicate,
      ipAddress: req.ip,
    });
    return sendSuccess(res, data, 'Prospect created successfully', 201);
  } catch (err) {
    return next(err);
  }
}

export async function getOne(req, res, next) {
  try {
    const data = await prospectService.getProspectDetail(req.user._id, req.params.id);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function update(req, res, next) {
  try {
    const data = await prospectService.updateProspect(req.user._id, req.params.id, req.body, req.ip);
    return sendSuccess(res, data, 'Prospect updated');
  } catch (err) {
    return next(err);
  }
}

export async function addNote(req, res, next) {
  try {
    const data = await prospectService.addProspectNote(req.user._id, req.params.id, req.body.note);
    return sendSuccess(res, data, 'Note added', 201);
  } catch (err) {
    return next(err);
  }
}

export async function convert(req, res, next) {
  try {
    const data = await prospectService.convertProspectToLead(req.user._id, req.params.id, req.body, req.ip);
    return sendSuccess(res, data, `Converted to Lead ${data.lead.leadId}`, 201);
  } catch (err) {
    return next(err);
  }
}

export async function remove(req, res, next) {
  try {
    const data = await prospectService.deleteProspect(req.user._id, req.params.id, req.ip);
    return sendSuccess(res, data, 'Prospect removed');
  } catch (err) {
    return next(err);
  }
}

export async function markLost(req, res, next) {
  try {
    const data = await prospectService.markLostProspect(req.user._id, req.params.id, req.body?.reason, req.ip);
    return sendSuccess(res, data, 'Prospect moved to Lost Clients.');
  } catch (err) {
    return next(err);
  }
}

export async function restore(req, res, next) {
  try {
    const data = await prospectService.restoreProspect(req.user._id, req.params.id, req.ip);
    return sendSuccess(res, data, 'Client restored to active Prospects.');
  } catch (err) {
    return next(err);
  }
}
