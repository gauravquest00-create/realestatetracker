import ImportJob from '../models/ImportJob.js';
import Prospect from '../models/Prospect.js';
import { parseUploadedSpreadsheet } from './parsers/fileParser.js';
import { suggestFieldMapping, TARGET_PROSPECT_FIELDS } from './mappers/smartMapper.js';
import { validateMappedRows } from './validators/importValidator.js';
import { createProspect } from '../services/prospectService.js';
import { generateEntityCode } from '../utils/idGenerator.js';
import { recordActivity } from '../helpers/historyHelper.js';

export async function uploadAndAnalyzeImport(ownerId, file, targetModule = 'prospects') {
  const parsed = parseUploadedSpreadsheet(file.buffer, file.originalname);
  if (parsed.rows.length === 0) {
    const err = new Error('The uploaded file has no data rows.');
    err.statusCode = 400;
    throw err;
  }

  const suggestedMapping = suggestFieldMapping(parsed.headers, parsed.rows.slice(0, 5));
  const jobId = await generateEntityCode(ownerId, 'IMP');

  const job = await ImportJob.create({
    owner: ownerId,
    jobId,
    targetModule,
    fileName: file.originalname,
    fileType: parsed.fileType,
    sheetName: parsed.sheetName,
    headers: parsed.headers,
    suggestedMapping,
    confirmedMapping: suggestedMapping,
    rawRows: parsed.rows.slice(0, 2000),
    summary: { totalRows: parsed.rows.length },
    status: 'Uploaded',
  });

  return {
    jobId: job.jobId,
    fileName: job.fileName,
    fileType: job.fileType,
    sheetName: job.sheetName,
    headers: job.headers,
    suggestedMapping,
    targetFields: TARGET_PROSPECT_FIELDS,
    sampleRows: parsed.rows.slice(0, 5),
    totalRows: parsed.rows.length,
  };
}

export async function previewImportWithMapping(ownerId, jobId, mapping) {
  const job = await ImportJob.findOne({ owner: ownerId, jobId });
  if (!job) {
    const err = new Error('Import job not found.');
    err.statusCode = 404;
    throw err;
  }

  const { validRecords, invalidRecords, duplicateRecords } = await validateMappedRows(ownerId, job.rawRows, mapping);

  job.confirmedMapping = mapping;
  job.summary = {
    ...job.summary,
    totalRows: job.rawRows.length,
    validRows: validRecords.length,
    invalidRows: invalidRecords.length,
    duplicateRows: duplicateRecords.length,
  };
  job.validationErrors = invalidRecords.slice(0, 100);
  job.status = 'Previewed';
  await job.save();

  return {
    jobId: job.jobId,
    summary: job.summary,
    validPreview: validRecords.slice(0, 20),
    invalidRecords: invalidRecords.slice(0, 50),
    duplicateRecords: duplicateRecords.slice(0, 50),
  };
}

export async function executeConfirmedImport(ownerId, jobId, { mapping, duplicateStrategy = 'skip', ipAddress = '' }) {
  const job = await ImportJob.findOne({ owner: ownerId, jobId });
  if (!job) {
    const err = new Error('Import job not found.');
    err.statusCode = 404;
    throw err;
  }
  if (job.status === 'Completed') {
    const err = new Error('This import job has already been executed.');
    err.statusCode = 400;
    throw err;
  }

  const finalMapping = mapping || job.confirmedMapping;
  const { validRecords, invalidRecords, duplicateRecords } = await validateMappedRows(ownerId, job.rawRows, finalMapping);

  let importedCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;
  let failedCount = invalidRecords.length;

  for (const rec of validRecords) {
    try {
      await createProspect(ownerId, rec.data, { allowDuplicate: true, actionSource: 'import', ipAddress });
      importedCount += 1;
    } catch {
      failedCount += 1;
    }
  }

  for (const dup of duplicateRecords) {
    if (duplicateStrategy === 'skip') {
      skippedCount += 1;
    } else if (duplicateStrategy === 'update' && dup.existingId) {
      const existing = await Prospect.findOne({ owner: ownerId, _id: dup.existingId });
      if (existing) {
        if (dup.data.budget) existing.budget = dup.data.budget;
        if (dup.data.propertyType) existing.propertyType = dup.data.propertyType;
        if (dup.data.preferredLocation) existing.preferredLocation = dup.data.preferredLocation;
        if (dup.data.notes) existing.notes = existing.notes ? `${existing.notes}
[Import] ${dup.data.notes}` : dup.data.notes;
        await existing.save();
        await recordActivity({
          owner: ownerId,
          entityId: existing.prospectId,
          entityRef: existing._id,
          entityType: 'Prospect',
          relatedProspectId: existing.prospectId,
          eventType: 'IMPORT_UPDATED',
          title: 'Updated via Smart Import',
          description: `Merged fields from ${job.fileName} without overwriting history.`,
          actionSource: 'import',
        });
        updatedCount += 1;
      } else {
        skippedCount += 1;
      }
    } else if (duplicateStrategy === 'create_new') {
      try {
        await createProspect(ownerId, dup.data, { allowDuplicate: true, actionSource: 'import', ipAddress });
        importedCount += 1;
      } catch {
        failedCount += 1;
      }
    }
  }

  job.confirmedMapping = finalMapping;
  job.duplicateStrategy = duplicateStrategy;
  job.summary = {
    totalRows: job.rawRows.length,
    validRows: validRecords.length,
    invalidRows: invalidRecords.length,
    duplicateRows: duplicateRecords.length,
    importedCount,
    updatedCount,
    skippedCount,
    failedCount,
  };
  job.status = 'Completed';
  job.completedAt = new Date();
  job.rawRows = []; // clear raw staging payload after completion
  await job.save();

  await recordActivity({
    owner: ownerId,
    entityId: job.jobId,
    entityRef: job._id,
    entityType: 'Import',
    eventType: 'IMPORT_COMPLETED',
    title: `Import Completed: ${job.fileName}`,
    description: `Imported ${importedCount}, Updated ${updatedCount}, Skipped ${skippedCount}, Invalid ${failedCount}`,
    actionSource: 'import',
  });

  return job;
}

export async function listImportJobs(ownerId) {
  return ImportJob.find({ owner: ownerId })
    .select('-rawRows')
    .sort({ createdAt: -1 })
    .limit(20)
    .lean();
}
