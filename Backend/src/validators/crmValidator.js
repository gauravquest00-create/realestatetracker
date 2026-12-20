import { isValidEmail, isValidPhone } from '../helpers/duplicateHelper.js';

export function validateProspect(body) {
  const errors = [];
  if (!body.name || String(body.name).trim().length < 2) errors.push('Client name is required.');
  if (!body.phone || !isValidPhone(body.phone)) errors.push('A valid phone number (at least 10 digits) is required.');
  if (body.email && !isValidEmail(body.email)) errors.push('Email address is invalid.');
  return errors;
}

export function validateFollowUp(body) {
  const errors = [];
  if (!body.entityType || !['Prospect', 'Lead'].includes(body.entityType)) errors.push('Select a valid Prospect or Lead.');
  if (!body.entityRef) errors.push('Target client reference is required.');
  if (!body.scheduledAt || Number.isNaN(new Date(body.scheduledAt).getTime())) errors.push('Valid schedule date & time is required.');
  return errors;
}

export function validateMeeting(body) {
  const errors = [];
  if (!body.title || String(body.title).trim().length < 2) errors.push('Meeting title is required.');
  if (!body.scheduledAt || Number.isNaN(new Date(body.scheduledAt).getTime())) errors.push('Valid meeting date & time is required.');
  return errors;
}

export function validateSiteVisit(body) {
  const errors = [];
  if (!body.entityRef) errors.push('Client reference is required.');
  if (!body.projectName || String(body.projectName).trim().length < 2) errors.push('Project name is required.');
  if (!body.scheduledAt || Number.isNaN(new Date(body.scheduledAt).getTime())) errors.push('Valid site visit date & time is required.');
  return errors;
}

export function validateDeal(body) {
  const errors = [];
  if (!body.leadRef) errors.push('A qualified Lead must be linked to create a Deal.');
  if (!body.projectName || String(body.projectName).trim().length < 2) errors.push('Project name is required.');
  if (body.dealValue === undefined || Number(body.dealValue) < 0) errors.push('Deal value must be a non-negative number.');
  return errors;
}

export function validateProject(body) {
  const errors = [];
  if (!body.name || String(body.name).trim().length < 2) errors.push('Project name is required.');
  if (!body.location || String(body.location).trim().length < 2) errors.push('Project location is required.');
  return errors;
}
