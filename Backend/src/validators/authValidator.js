import { isValidEmail } from '../helpers/duplicateHelper.js';

export function validateLogin(body) {
  const errors = [];
  if (!body.email || !isValidEmail(body.email)) errors.push('Enter a valid email address.');
  if (!body.password || String(body.password).length < 6) errors.push('Password must be at least 6 characters.');
  return errors;
}

export function validateRegister(body) {
  const errors = validateLogin(body);
  if (!body.name || String(body.name).trim().length < 2) errors.push('Full name is required.');
  return errors;
}

export function validateForgotPassword(body) {
  const errors = [];
  if (!body.email || !isValidEmail(body.email)) errors.push('Enter a valid registered email address.');
  return errors;
}

export function validateChangePassword(body) {
  const errors = [];
  if (!body.currentPassword) errors.push('Current password is required.');
  if (!body.newPassword || String(body.newPassword).length < 8) {
    errors.push('New password must be at least 8 characters.');
  }
  return errors;
}
