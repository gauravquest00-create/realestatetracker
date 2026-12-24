import * as callingService from '../services/callingService.js';
import { sendSuccess } from '../utils/response.js';

export async function listSheets(req, res, next) {
  try {
    const data = await callingService.listCallingSheets(req.user._id);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function connectGoogle(req, res, next) {
  try {
    const data = await callingService.connectGoogleSheet(req.user._id, req.body || {});
    return sendSuccess(res, data, `Connected Google Sheet (${data.syncStats.totalRows} rows synced).`, 201);
  } catch (err) {
    return next(err);
  }
}

export async function syncSheet(req, res, next) {
  try {
    const data = await callingService.syncGoogleSheet(req.user._id, req.params.id);
    return sendSuccess(res, data, `Synced ${data.syncStats.added} new row(s), ${data.syncStats.updated} updated.`);
  } catch (err) {
    return next(err);
  }
}

export async function importFile(req, res, next) {
  try {
    if (!req.file) {
      const err = new Error('Please upload an Excel (.xlsx/.xls) or CSV file.');
      err.statusCode = 400;
      throw err;
    }
    const data = await callingService.importCallingFile(req.user._id, {
      name: req.body?.name || '',
      webAppUrl: req.body?.webAppUrl || '',
      buffer: req.file.buffer,
      originalname: req.file.originalname,
    });
    return sendSuccess(res, data, `Imported ${data.syncStats.totalRows} calling rows.`, 201);
  } catch (err) {
    return next(err);
  }
}

export async function listRecords(req, res, next) {
  try {
    const data = await callingService.listCallingRecords(req.user._id, req.query);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function updateRecord(req, res, next) {
  try {
    const data = await callingService.updateCallingRecord(req.user._id, req.params.id, req.body || {});
    const msg = data.syncResult?.synced
      ? 'Updated & synced to Google Sheet.'
      : data.syncResult?.localOnly
      ? 'Updated locally.'
      : `Saved locally (Sheet sync warning: ${data.syncResult?.error || 'failed'}).`;
    return sendSuccess(res, data, msg);
  } catch (err) {
    return next(err);
  }
}

export async function convertRecord(req, res, next) {
  try {
    const data = await callingService.convertCallingRecordToProspect(req.user._id, req.params.id, req.body || {});
    const msg = data.alreadyConverted
      ? `Already converted to Prospect ${data.record.prospectId}.`
      : `Converted to Prospect ${data.prospect.prospectId}${data.syncResult?.synced ? ' & updated Google Sheet!' : '.'}`;
    return sendSuccess(res, data, msg, 201);
  } catch (err) {
    return next(err);
  }
}

export async function removeSheet(req, res, next) {
  try {
    const data = await callingService.deleteCallingSheet(req.user._id, req.params.id);
    return sendSuccess(res, data, 'Calling sheet removed from CRM (Google Sheet untouched).');
  } catch (err) {
    return next(err);
  }
}

export async function retrySync(req, res, next) {
  try {
    const data = await callingService.retryFailedSync(req.user._id, req.params.id);
    return sendSuccess(res, data, `Retried sync: ${data.syncedCount} synced, ${data.failedCount} failed.`);
  } catch (err) {
    return next(err);
  }
}
