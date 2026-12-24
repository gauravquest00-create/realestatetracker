import mongoose from 'mongoose';
import * as XLSX from 'xlsx';
import CallingSheet from '../models/CallingSheet.js';
import CallingRecord from '../models/CallingRecord.js';
import { normalizePhone } from '../helpers/duplicateHelper.js';
import { getIstParts } from '../utils/dateTime.js';
import { createProspect } from './prospectService.js';

const VALID_CALL_STATUSES = [
  'Not Called',
  'Connected',
  'Call Back',
  'Busy',
  'Switch Off',
  'No Response',
  'Not Interested',
  'Interested',
  'Prospect',
];
const VALID_SET = new Set(VALID_CALL_STATUSES);

/**
 * Case-insensitive & typo-tolerant status normalizer.
 * Handles direct Google Sheet edits like "not intrstd", "CALL BACK", "rnr", "switchoff", "intrested", etc.
 */
export function normalizeCallStatus(rawInput = '') {
  const raw = String(rawInput || '').trim();
  if (!raw) return 'Not Called';
  if (VALID_SET.has(raw)) return raw;

  const s = raw.toLowerCase().replace(/[_-]+/g, ' ').replace(/[^a-z0-9\s]/g, '').replace(/\s+/g, ' ').trim();
  if (!s) return 'Not Called';

  // Exact lowercase checks
  for (const st of VALID_CALL_STATUSES) {
    if (s === st.toLowerCase()) return st;
  }

  // Prospect / Converted
  if (/\b(prospect|converted|convert|qualified|lead|^p\d+)\b/.test(s) || s.startsWith('prosp')) {
    return 'Prospect';
  }
  // Not Interested (must check BEFORE "interested"!)
  if (/\b(not\s*int|no\s*int|not\s*plan|uninterested|disinterested|reject|declined|nahi|not\s*looking|already\s*bought|^ni$)\b/.test(s)) {
    return 'Not Interested';
  }
  // Interested
  if (/\b(interest|intrstd|intrest|intrested|intrst|hot|warm|positive|wants?|site\s*visit|visit)\b/.test(s)) {
    return 'Interested';
  }
  // Call Back
  if (/\b(call\s*back|callback|cal\s*back|cb|call\s*later|call\s*tomorrow|call\s*tmrw|call\s*again|follow\s*up|followup|fu|reschedule)\b/.test(s)) {
    return 'Call Back';
  }
  // Switch Off / Unreachable
  if (/\b(switch\s*off|switchoff|switched\s*off|sw\s*off|so|power\s*off|unreachable|not\s*reachable|out\s*of\s*reach|invalid|wrong\s*number|wrong\s*no)\b/.test(s)) {
    return 'Switch Off';
  }
  // No Response / RNR
  if (/\b(no\s*resp|no\s*response|no\s*ans|no\s*answer|rnr|ring|ringing|not\s*pick|didnt\s*pick|unanswered|missed|np|nr|cut)\b/.test(s)) {
    return 'No Response';
  }
  // Busy
  if (/\b(busy|bzy|engaged|line\s*busy|in\s*meeting|driving|on\s*another\s*call|waiting)\b/.test(s)) {
    return 'Busy';
  }
  // Connected
  if (/\b(connect|connected|talked|spoke|answered|done|ok|details\s*shared|shared)\b/.test(s)) {
    return 'Connected';
  }
  // Not Called / Fresh
  if (/\b(not\s*call|uncalled|pending|fresh|new|todo|blank)\b/.test(s)) {
    return 'Not Called';
  }

  return 'Not Called';
}

function pickField(rowObj = {}, patterns = []) {
  const entries = Object.entries(rowObj);
  for (const pat of patterns) {
    const found = entries.find(([k]) => pat.test(String(k || '').trim()));
    if (found && String(found[1] || '').trim() !== '') {
      return String(found[1]).trim();
    }
  }
  return '';
}

function mapRawRow(rowObj = {}) {
  const name = pickField(rowObj, [/^name$/i, /full\s*name/i, /client/i, /customer/i, /lead\s*name/i]);
  const phone = pickField(rowObj, [/^phone$/i, /mobile/i, /contact/i, /whatsapp/i, /number/i, /tel/i]);
  const email = pickField(rowObj, [/email/i, /mail/i]);
  const location = pickField(rowObj, [/location/i, /sector/i, /city/i, /area/i, /address/i]);
  const requirement = pickField(rowObj, [/requirement/i, /property/i, /project/i, /bhk/i, /type/i, /size/i]);
  const budget = pickField(rowObj, [/budget/i, /price/i, /amount/i]);
  const rawStatus = pickField(rowObj, [/call\s*status/i, /^status$/i, /disposition/i, /response/i]);
  const remark = pickField(rowObj, [/remark/i, /note/i, /comment/i, /feedback/i]);
  const prospectId = pickField(rowObj, [/prospect\s*id/i]);

  const callStatus = prospectId ? 'Prospect' : normalizeCallStatus(rawStatus);

  return {
    name: name || 'Unknown Contact',
    phone,
    normalizedPhone: normalizePhone(phone),
    email,
    location,
    requirement,
    budget,
    rawStatus,
    callStatus,
    remark,
    prospectId,
    isProspect: Boolean(prospectId || callStatus === 'Prospect'),
  };
}

function validateWebAppUrl(url) {
  const clean = String(url || '').trim();
  if (!clean) return '';
  if (!/^https:\/\/script\.google\.com\//i.test(clean) && !/^https:\/\//i.test(clean)) {
    const err = new Error('Please paste a valid Google Apps Script Web App URL (https://script.google.com/macros/s/.../exec).');
    err.statusCode = 400;
    throw err;
  }
  return clean;
}

async function fetchRowsFromAppsScript(webAppUrl, tabName = '') {
  const sep = webAppUrl.includes('?') ? '&' : '?';
  const url = `${webAppUrl}${sep}action=list${tabName ? `&tab=${encodeURIComponent(tabName)}` : ''}`;
  const res = await fetch(url, { method: 'GET', redirect: 'follow' });
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    const err = new Error('Google Sheet Web App did not return valid JSON. Make sure "Who has access" is set to "Anyone" and the URL ends with /exec.');
    err.statusCode = 400;
    throw err;
  }
  if (!json.success) {
    const err = new Error(json.message || 'Failed to read rows from Google Sheet.');
    err.statusCode = 400;
    throw err;
  }
  return json;
}

async function pushRowUpdateToAppsScript(sheet, payload) {
  if (!sheet || !sheet.webAppUrl) {
    return { synced: false, localOnly: true };
  }
  try {
    const res = await fetch(sheet.webAppUrl, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update',
        tab: sheet.sheetTabName || '',
        ...payload,
      }),
    });
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      return { synced: false, error: 'Non-JSON response from Apps Script' };
    }
    if (!json?.success) {
      return { synced: false, error: json?.message || 'Apps Script update failed' };
    }
    return { synced: true };
  } catch (err) {
    return { synced: false, error: err.message };
  }
}

async function upsertRecordsFromRows(ownerId, sheet, rows = [], isGoogle = false) {
  let added = 0;
  let updated = 0;

  for (const row of rows) {
    const rowNumber = Number(row.rowNumber);
    if (!rowNumber || rowNumber < 2) continue;
    const rawData = row.data || {};
    const mapped = mapRawRow(rawData);

    const existing = await CallingRecord.findOne({ owner: ownerId, sheet: sheet._id, sheetRowNumber: rowNumber });
    if (!existing) {
      await CallingRecord.create({
        owner: ownerId,
        sheet: sheet._id,
        sheetRowNumber: rowNumber,
        name: mapped.name,
        phone: mapped.phone,
        normalizedPhone: mapped.normalizedPhone,
        email: mapped.email,
        location: mapped.location,
        requirement: mapped.requirement,
        budget: mapped.budget,
        callStatus: mapped.callStatus,
        remark: mapped.remark,
        prospectId: mapped.prospectId,
        isProspect: mapped.isProspect,
        rawData,
        sheetSyncStatus: isGoogle ? 'synced' : 'local',
      });
      added += 1;
    } else {
      existing.name = mapped.name || existing.name;
      existing.phone = mapped.phone || existing.phone;
      existing.normalizedPhone = mapped.normalizedPhone || existing.normalizedPhone;
      existing.email = mapped.email || existing.email;
      existing.location = mapped.location || existing.location;
      existing.requirement = mapped.requirement || existing.requirement;
      existing.budget = mapped.budget || existing.budget;
      existing.rawData = rawData;

      // Sheet-wins smart pull for direct edits made in Google Sheet (only when no pending CRM error)
      if (isGoogle && existing.sheetSyncStatus !== 'error') {
        if (mapped.rawStatus && !existing.isProspect) {
          existing.callStatus = mapped.callStatus;
        }
        if (mapped.remark && mapped.remark !== existing.remark) {
          existing.remark = mapped.remark;
        }
        if (mapped.prospectId && !existing.prospectId) {
          existing.prospectId = mapped.prospectId;
          existing.isProspect = true;
          existing.callStatus = 'Prospect';
        }
        existing.sheetSyncStatus = 'synced';
      }

      await existing.save();
      updated += 1;
    }
  }

  const totalRows = await CallingRecord.countDocuments({ owner: ownerId, sheet: sheet._id });
  sheet.totalRows = totalRows;
  sheet.lastSyncedAt = new Date();
  sheet.lastSyncError = '';
  await sheet.save();

  return { added, updated, totalRows };
}

export async function listCallingSheets(ownerId) {
  const todayKey = getIstParts(new Date()).dateKey;
  const sheets = await CallingSheet.find({ owner: ownerId }).sort({ createdAt: -1 }).lean();

  const stats = await Promise.all(
    sheets.map(async (s) => {
      const [totalRows, calledCount, calledToday, prospectCount, interestedCount, errorCount] = await Promise.all([
        CallingRecord.countDocuments({ owner: ownerId, sheet: s._id }),
        CallingRecord.countDocuments({ owner: ownerId, sheet: s._id, callStatus: { $ne: 'Not Called' } }),
        CallingRecord.countDocuments({ owner: ownerId, sheet: s._id, lastCalledDateKey: todayKey }),
        CallingRecord.countDocuments({ owner: ownerId, sheet: s._id, isProspect: true }),
        CallingRecord.countDocuments({ owner: ownerId, sheet: s._id, callStatus: 'Interested' }),
        CallingRecord.countDocuments({ owner: ownerId, sheet: s._id, sheetSyncStatus: 'error' }),
      ]);
      return {
        ...s,
        totalRows,
        calledCount,
        calledToday,
        prospectCount,
        interestedCount,
        errorCount,
      };
    })
  );

  return { items: stats };
}

export async function connectGoogleSheet(ownerId, { name = '', webAppUrl = '', sheetTabName = '' } = {}) {
  const cleanUrl = validateWebAppUrl(webAppUrl);
  if (!cleanUrl) {
    const err = new Error('Google Apps Script Web App URL is required.');
    err.statusCode = 400;
    throw err;
  }

  const json = await fetchRowsFromAppsScript(cleanUrl, sheetTabName);
  const sheetTitle = String(name || json.sheetName || 'Google Calling Sheet').trim();

  let sheet = await CallingSheet.findOne({ owner: ownerId, webAppUrl: cleanUrl, sheetTabName: sheetTabName || '' });
  if (!sheet) {
    sheet = await CallingSheet.create({
      owner: ownerId,
      name: sheetTitle,
      sourceType: 'google_sheet',
      webAppUrl: cleanUrl,
      sheetTabName: String(sheetTabName || '').trim(),
      headers: Array.isArray(json.headers) ? json.headers : [],
    });
  } else {
    sheet.name = sheetTitle;
    sheet.headers = Array.isArray(json.headers) ? json.headers : sheet.headers;
    await sheet.save();
  }

  const syncStats = await upsertRecordsFromRows(ownerId, sheet, json.rows || [], true);
  return { sheet, syncStats };
}

export async function syncGoogleSheet(ownerId, sheetId) {
  const sheet = await CallingSheet.findOne({ owner: ownerId, _id: sheetId });
  if (!sheet) {
    const err = new Error('Calling sheet not found.');
    err.statusCode = 404;
    throw err;
  }
  if (!sheet.webAppUrl) {
    const err = new Error('This sheet is not linked to a Google Apps Script Web App URL.');
    err.statusCode = 400;
    throw err;
  }

  const json = await fetchRowsFromAppsScript(sheet.webAppUrl, sheet.sheetTabName);
  if (Array.isArray(json.headers)) sheet.headers = json.headers;
  const syncStats = await upsertRecordsFromRows(ownerId, sheet, json.rows || [], true);
  return { sheet, syncStats };
}

export async function retryFailedSync(ownerId, sheetId) {
  const sheet = await CallingSheet.findOne({ owner: ownerId, _id: sheetId });
  if (!sheet || !sheet.webAppUrl) {
    const err = new Error('Google Sheet link not found for retry.');
    err.statusCode = 400;
    throw err;
  }
  const failedRows = await CallingRecord.find({ owner: ownerId, sheet: sheet._id, sheetSyncStatus: 'error' });
  let syncedCount = 0;
  let failedCount = 0;

  for (const rec of failedRows) {
    const res = await pushRowUpdateToAppsScript(sheet, {
      rowNumber: rec.sheetRowNumber,
      status: rec.callStatus,
      remark: rec.remark,
      prospectId: rec.prospectId || '',
    });
    if (res.synced) {
      rec.sheetSyncStatus = 'synced';
      rec.lastSyncError = '';
      syncedCount += 1;
    } else {
      rec.lastSyncError = res.error || 'Sync failed';
      failedCount += 1;
    }
    await rec.save();
  }

  return { syncedCount, failedCount };
}

export async function importCallingFile(ownerId, { name = '', webAppUrl = '', buffer, originalname = 'calling.xlsx' }) {
  const cleanUrl = webAppUrl ? validateWebAppUrl(webAppUrl) : '';
  const workbook = XLSX.read(buffer, { type: 'buffer' });
  const firstSheetName = workbook.SheetNames[0];
  const ws = workbook.Sheets[firstSheetName];
  const matrix = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });

  if (!matrix || matrix.length < 2) {
    const err = new Error('The uploaded file has no data rows.');
    err.statusCode = 400;
    throw err;
  }

  const headers = matrix[0].map((h, i) => String(h || '').trim() || `Column ${i + 1}`);
  const rows = [];
  for (let r = 1; r < matrix.length; r += 1) {
    const arr = matrix[r];
    if (!arr.some((cell) => String(cell || '').trim() !== '')) continue;
    const obj = {};
    for (let c = 0; c < headers.length; c += 1) {
      obj[headers[c]] = arr[c] !== undefined ? String(arr[c]).trim() : '';
    }
    rows.push({ rowNumber: r + 1, data: obj });
  }

  const sheetTitle = String(name || originalname.replace(/\.(xlsx|xls|csv)$/i, '') || 'Imported Calling Sheet').trim();
  const sheet = await CallingSheet.create({
    owner: ownerId,
    name: sheetTitle,
    sourceType: cleanUrl ? 'google_sheet' : 'file_import',
    webAppUrl: cleanUrl,
    headers,
    totalRows: rows.length,
    lastSyncedAt: new Date(),
  });

  const syncStats = await upsertRecordsFromRows(ownerId, sheet, rows, Boolean(cleanUrl));
  return { sheet, syncStats };
}

export async function listCallingRecords(ownerId, query = {}) {
  const { sheetId, status, search, page = 1, limit = 100 } = query;
  const baseFilter = { owner: ownerId };
  if (sheetId && sheetId !== 'All') baseFilter.sheet = sheetId;

  const filter = { ...baseFilter };
  if (status && status !== 'All') filter.callStatus = normalizeCallStatus(status);
  if (search) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [
      { name: regex },
      { phone: regex },
      { location: regex },
      { requirement: regex },
      { remark: regex },
      { prospectId: regex },
    ];
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(300, Math.max(1, Number(limit) || 100));
  const skip = (pageNum - 1) * limitNum;

  const aggMatch = {
    owner: mongoose.Types.ObjectId.isValid(ownerId)
      ? new mongoose.Types.ObjectId(ownerId)
      : ownerId,
  };
  if (sheetId && sheetId !== 'All') {
    aggMatch.sheet = mongoose.Types.ObjectId.isValid(sheetId)
      ? new mongoose.Types.ObjectId(sheetId)
      : sheetId;
  }

  const [items, total, aggCounts, errorCount] = await Promise.all([
    CallingRecord.find(filter).sort({ sheetRowNumber: 1 }).skip(skip).limit(limitNum).lean(),
    CallingRecord.countDocuments(filter),
    CallingRecord.aggregate([
      { $match: aggMatch },
      { $group: { _id: '$callStatus', count: { $sum: 1 } } },
    ]),
    CallingRecord.countDocuments({ ...baseFilter, sheetSyncStatus: 'error' }),
  ]);

  const statusCounts = { All: 0 };
  for (const st of VALID_CALL_STATUSES) statusCounts[st] = 0;
  for (const row of aggCounts) {
    const key = row._id && VALID_SET.has(row._id) ? row._id : normalizeCallStatus(row._id || '');
    statusCounts[key] = (statusCounts[key] || 0) + row.count;
    statusCounts.All += row.count;
  }

  return {
    items,
    statusCounts,
    errorCount,
    pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) || 1 },
  };
}

export async function updateCallingRecord(ownerId, id, payload = {}) {
  const record = await CallingRecord.findOne({ owner: ownerId, _id: id });
  if (!record) {
    const err = new Error('Calling record not found.');
    err.statusCode = 404;
    throw err;
  }

  const sheet = await CallingSheet.findOne({ owner: ownerId, _id: record.sheet });
  const now = new Date();
  const todayKey = getIstParts(now).dateKey;

  if (payload.callStatus !== undefined) {
    record.callStatus = normalizeCallStatus(payload.callStatus);
  }
  if (payload.remark !== undefined) {
    record.remark = String(payload.remark).trim();
  }
  if (payload.incrementCall || (payload.callStatus && record.callStatus !== 'Not Called')) {
    if (payload.incrementCall) record.callCount = (record.callCount || 0) + 1;
    record.lastCalledAt = now;
    record.lastCalledDateKey = todayKey;
  }

  const syncResult = await pushRowUpdateToAppsScript(sheet, {
    rowNumber: record.sheetRowNumber,
    status: record.callStatus,
    remark: record.remark,
    prospectId: record.prospectId || '',
  });

  if (syncResult.localOnly) {
    record.sheetSyncStatus = 'local';
    record.lastSyncError = '';
  } else if (syncResult.synced) {
    record.sheetSyncStatus = 'synced';
    record.lastSyncError = '';
  } else {
    record.sheetSyncStatus = 'error';
    record.lastSyncError = syncResult.error || 'Sync failed';
  }

  await record.save();
  return { record, syncResult };
}

export async function convertCallingRecordToProspect(ownerId, id, overrides = {}) {
  const record = await CallingRecord.findOne({ owner: ownerId, _id: id });
  if (!record) {
    const err = new Error('Calling record not found.');
    err.statusCode = 404;
    throw err;
  }

  if (record.isProspect && record.prospectRef) {
    return { record, alreadyConverted: true };
  }

  const cleanPhone = String(overrides.phone || record.phone || '').trim();
  if (!cleanPhone) {
    const err = new Error('Phone number is required to convert to Prospect.');
    err.statusCode = 400;
    throw err;
  }

  const prospect = await createProspect(
    ownerId,
    {
      name: String(overrides.name || record.name || 'Calling Lead').trim(),
      phone: cleanPhone,
      email: overrides.email || record.email || '',
      location: overrides.location || record.location || '',
      preferredLocation: overrides.location || record.location || '',
      propertyType: overrides.propertyType || 'Plot',
      sizeRequirement: overrides.sizeRequirement || record.requirement || '',
      budget: overrides.budget || record.budget || '',
      source: 'Cold Call',
      temperature: overrides.temperature || 'Warm',
      status: 'Interested',
      notes: overrides.notes || record.remark || `Converted from Calling Sheet (Row #${record.sheetRowNumber}).`,
    },
    { allowDuplicate: true, actionSource: 'calling_module' }
  );

  record.isProspect = true;
  record.prospectRef = prospect._id;
  record.prospectId = prospect.prospectId;
  record.callStatus = 'Prospect';
  const baseRemark = overrides.remark !== undefined ? String(overrides.remark).trim() : record.remark;
  const tag = `Converted to Prospect (${prospect.prospectId})`;
  record.remark = baseRemark && !baseRemark.includes(prospect.prospectId) ? `${tag} — ${baseRemark}` : baseRemark || tag;
  record.lastCalledAt = new Date();
  record.lastCalledDateKey = getIstParts(new Date()).dateKey;

  const sheet = await CallingSheet.findOne({ owner: ownerId, _id: record.sheet });
  const syncResult = await pushRowUpdateToAppsScript(sheet, {
    rowNumber: record.sheetRowNumber,
    status: 'Prospect',
    remark: record.remark,
    prospectId: prospect.prospectId,
  });

  if (syncResult.localOnly) {
    record.sheetSyncStatus = 'local';
  } else if (syncResult.synced) {
    record.sheetSyncStatus = 'synced';
    record.lastSyncError = '';
  } else {
    record.sheetSyncStatus = 'error';
    record.lastSyncError = syncResult.error || 'Sync failed';
  }

  await record.save();
  return { record, prospect, syncResult, alreadyConverted: false };
}

export async function deleteCallingSheet(ownerId, sheetId) {
  const sheet = await CallingSheet.findOneAndDelete({ owner: ownerId, _id: sheetId });
  if (!sheet) {
    const err = new Error('Calling sheet not found.');
    err.statusCode = 404;
    throw err;
  }
  await CallingRecord.deleteMany({ owner: ownerId, sheet: sheet._id });
  return { deleted: true };
}
