import multer from 'multer';

const ALLOWED_IMPORT_EXT = ['.csv', '.xlsx', '.xls'];
const ALLOWED_MEDIA_MIME = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

export const importFileUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter(req, file, cb) {
    const lower = (file.originalname || '').toLowerCase();
    const ok = ALLOWED_IMPORT_EXT.some((ext) => lower.endsWith(ext));
    if (!ok) {
      const err = new Error('Unsupported file format. Upload CSV, XLSX, or XLS files only.');
      err.statusCode = 400;
      return cb(err);
    }
    return cb(null, true);
  },
});

export const mediaFileUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter(req, file, cb) {
    if (!ALLOWED_MEDIA_MIME.includes(file.mimetype)) {
      const err = new Error('Unsupported media type. Allowed: JPG, PNG, WEBP, PDF.');
      err.statusCode = 400;
      return cb(err);
    }
    return cb(null, true);
  },
});
