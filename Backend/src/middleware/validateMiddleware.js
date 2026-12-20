import { sendError } from '../utils/response.js';

export function validateBody(validatorFn) {
  return (req, res, next) => {
    const errors = validatorFn(req.body || {});
    if (errors.length > 0) {
      return sendError(res, errors[0], 400, errors);
    }
    return next();
  };
}
