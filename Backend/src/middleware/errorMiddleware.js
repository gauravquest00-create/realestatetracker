import { logger } from '../utils/logger.js';
import { sendError } from '../utils/response.js';

export function notFoundHandler(req, res) {
  return sendError(res, `Route not found: ${req.method} ${req.originalUrl}`, 404);
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  const statusCode = err.statusCode || (err.name === 'ValidationError' ? 400 : 500);
  if (statusCode >= 500) {
    logger.error(err.message || 'Unhandled error', { stack: err.stack, path: req.originalUrl });
  }

  if (err.code === 11000) {
    return sendError(res, 'A record with this unique identifier already exists.', 409);
  }

  return sendError(res, err.message || 'Internal server error', statusCode, err.errors);
}
