import * as XLSX from 'xlsx';

export function buildExportBuffer(rows = [], format = 'xlsx', sheetName = 'Export') {
  const safeRows = rows.length > 0 ? rows : [{ message: 'No matching records found' }];
  const worksheet = XLSX.utils.json_to_sheet(safeRows);

  if (format === 'csv') {
    const csv = XLSX.utils.sheet_to_csv(worksheet);
    return {
      buffer: Buffer.from(csv, 'utf8'),
      contentType: 'text/csv; charset=utf-8',
      extension: 'csv',
    };
  }

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.slice(0, 31));
  const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  return {
    buffer,
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    extension: 'xlsx',
  };
}
