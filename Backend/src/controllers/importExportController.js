import * as importService from '../imports/importService.js';
import { generateModuleExport } from '../exports/exportService.js';
import { createFullBackup, validateAndRestoreBackup } from '../services/backupService.js';
import { sendError, sendSuccess } from '../utils/response.js';

export async function uploadImport(req, res, next) {
  try {
    if (!req.file) return sendError(res, 'Please select a CSV, XLSX, or XLS file.', 400);
    const data = await importService.uploadAndAnalyzeImport(req.user._id, req.file, req.body.targetModule || 'prospects');
    return sendSuccess(res, data, 'File parsed. Review smart mapping before importing.', 201);
  } catch (err) { return next(err); }
}

export async function previewImport(req, res, next) {
  try {
    const data = await importService.previewImportWithMapping(req.user._id, req.params.jobId, req.body.mapping || {});
    return sendSuccess(res, data, 'Preview validated');
  } catch (err) { return next(err); }
}

export async function confirmImport(req, res, next) {
  try {
    const data = await importService.executeConfirmedImport(req.user._id, req.params.jobId, {
      mapping: req.body.mapping,
      duplicateStrategy: req.body.duplicateStrategy || 'skip',
      ipAddress: req.ip,
    });
    return sendSuccess(res, data, 'Import completed');
  } catch (err) { return next(err); }
}

export async function listJobs(req, res, next) {
  try { return sendSuccess(res, await importService.listImportJobs(req.user._id)); } catch (err) { return next(err); }
}

export async function exportData(req, res, next) {
  try {
    const { moduleName = 'prospects', format = 'xlsx', status, startDate, endDate } = req.query;
    const fields = req.query.fields ? String(req.query.fields).split(',').filter(Boolean) : undefined;
    const ids = req.query.ids ? String(req.query.ids).split(',').filter(Boolean) : undefined;

    const { buffer, contentType, extension } = await generateModuleExport(req.user._id, {
      moduleName,
      format,
      status,
      startDate,
      endDate,
      ids,
      fields,
    });

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="real-estate-tracker-${moduleName}.${extension}"`);
    return res.send(buffer);
  } catch (err) { return next(err); }
}

export async function downloadBackup(req, res, next) {
  try {
    const backup = await createFullBackup(req.user._id);
    const json = JSON.stringify(backup, null, 2);
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', 'attachment; filename="real-estate-tracker-backup.json"');
    return res.send(json);
  } catch (err) { return next(err); }
}

export async function restoreBackup(req, res, next) {
  try {
    const dryRun = req.body.confirmRestore !== true;
    const result = await validateAndRestoreBackup(req.user._id, req.body.backup, { dryRun });
    return sendSuccess(res, result, dryRun ? 'Backup validated (dry run)' : 'Backup restored safely');
  } catch (err) { return next(err); }
}
