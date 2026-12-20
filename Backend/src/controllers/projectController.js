import * as projectService from '../services/projectService.js';
import { sendSuccess } from '../utils/response.js';

export async function list(req, res, next) {
  try { return sendSuccess(res, await projectService.listProjects(req.user._id, req.query)); } catch (err) { return next(err); }
}

export async function create(req, res, next) {
  try { return sendSuccess(res, await projectService.createProject(req.user._id, req.body), 'Project created', 201); } catch (err) { return next(err); }
}

export async function update(req, res, next) {
  try { return sendSuccess(res, await projectService.updateProject(req.user._id, req.params.id, req.body), 'Project updated'); } catch (err) { return next(err); }
}

export async function remove(req, res, next) {
  try { return sendSuccess(res, await projectService.deleteProject(req.user._id, req.params.id), 'Project deleted'); } catch (err) { return next(err); }
}
