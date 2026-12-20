import * as settingsService from '../services/settingsService.js';
import { sendSuccess } from '../utils/response.js';

export async function get(req, res, next) {
  try { return sendSuccess(res, await settingsService.getOrCreateSettings(req.user._id)); } catch (err) { return next(err); }
}

export async function update(req, res, next) {
  try { return sendSuccess(res, await settingsService.updateSettings(req.user._id, req.body, req.ip), 'Settings saved'); } catch (err) { return next(err); }
}
