import Prospect from '../../models/Prospect.js';
import { isValidEmail, isValidPhone, normalizePhone } from '../../helpers/duplicateHelper.js';

const VALID_SOURCES = ['Website', 'Reference', 'Ads', 'Walk-in', 'Broker Network', 'Cold Call', 'Portal', 'Import', 'Other'];
const VALID_TEMPS = ['Hot', 'Warm', 'Cold'];

export async function validateMappedRows(ownerId, rawRows = [], mapping = {}) {
  const existingProspects = await Prospect.find({ owner: ownerId })
    .select('_id prospectId name phone normalizedPhone')
    .lean();

  const existingByPhone = new Map();
  for (const p of existingProspects) {
    existingByPhone.set(p.normalizedPhone, p);
  }

  const seenInFile = new Set();
  const validRecords = [];
  const invalidRecords = [];
  const duplicateRecords = [];

  rawRows.forEach((raw, idx) => {
    const rowNumber = idx + 2; // 1-based header + data offset
    const mapped = {};

    for (const [sourceHeader, targetField] of Object.entries(mapping)) {
      if (!targetField || targetField === 'ignore') continue;
      mapped[targetField] = raw[sourceHeader] !== undefined ? String(raw[sourceHeader]).trim() : '';
    }

    const errors = [];
    if (!mapped.name || mapped.name.length < 2) errors.push('Missing client name');
    if (!mapped.phone || !isValidPhone(mapped.phone)) errors.push('Invalid or missing phone number');
    if (mapped.email && !isValidEmail(mapped.email)) errors.push('Invalid email address');

    if (mapped.source && !VALID_SOURCES.includes(mapped.source)) {
      mapped.source = 'Import';
    } else if (!mapped.source) {
      mapped.source = 'Import';
    }

    if (mapped.temperature && !VALID_TEMPS.includes(mapped.temperature)) {
      mapped.temperature = 'Warm';
    }

    if (errors.length > 0) {
      invalidRecords.push({ rowNumber, data: mapped, errors });
      return;
    }

    const normPhone = normalizePhone(mapped.phone);
    const existingMatch = existingByPhone.get(normPhone);
    const inFileDup = seenInFile.has(normPhone);
    seenInFile.add(normPhone);

    if (existingMatch || inFileDup) {
      duplicateRecords.push({
        rowNumber,
        data: mapped,
        reason: existingMatch
          ? `Matches existing prospect ${existingMatch.prospectId} (${existingMatch.name})`
          : 'Duplicate phone number within uploaded file',
        existingId: existingMatch ? String(existingMatch._id) : null,
        existingCode: existingMatch ? existingMatch.prospectId : null,
      });
    } else {
      validRecords.push({ rowNumber, data: mapped });
    }
  });

  return { validRecords, invalidRecords, duplicateRecords };
}
