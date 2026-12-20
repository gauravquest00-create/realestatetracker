import * as XLSX from 'xlsx';
import { parse as parseCsv } from 'csv-parse/sync';

export function parseUploadedSpreadsheet(buffer, originalName = '') {
  const lower = originalName.toLowerCase();

  if (lower.endsWith('.csv')) {
    const text = buffer.toString('utf8');
    const records = parseCsv(text, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
    });
    const headers = records.length > 0 ? Object.keys(records[0]) : [];
    return {
      fileType: 'CSV',
      sheetName: 'CSV',
      headers,
      rows: records,
    };
  }

  const workbook = XLSX.read(buffer, { type: 'buffer' });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    const err = new Error('The uploaded spreadsheet contains no sheets.');
    err.statusCode = 400;
    throw err;
  }
  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
  const headers = rows.length > 0 ? Object.keys(rows[0]) : [];
  const fileType = lower.endsWith('.xls') ? 'XLS' : 'XLSX';

  return { fileType, sheetName, headers, rows };
}
