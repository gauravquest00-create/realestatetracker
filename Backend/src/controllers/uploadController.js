import { uploadBufferToCloudinary } from '../integrations/cloudinary/mediaService.js';
import { isCloudinaryConfigured } from '../config/cloudinary.js';
import { sendError, sendSuccess } from '../utils/response.js';

export async function uploadMedia(req, res, next) {
  try {
    if (!isCloudinaryConfigured()) {
      return sendError(res, 'Cloudinary is optional and not configured in Backend/.env', 503);
    }
    if (!req.file) return sendError(res, 'No file uploaded.', 400);
    const result = await uploadBufferToCloudinary(req.file.buffer, {
      folder: req.body.folder || 'attachments',
      originalName: req.file.originalname,
      mimetype: req.file.mimetype,
    });
    return sendSuccess(res, result, 'Media uploaded', 201);
  } catch (err) { return next(err); }
}
