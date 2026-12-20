import Project from '../models/Project.js';
import { generateEntityCode } from '../utils/idGenerator.js';
import { recordActivity } from '../helpers/historyHelper.js';

export async function listProjects(ownerId, query = {}) {
  const { status, search } = query;
  const filter = { owner: ownerId };
  if (status && status !== 'All') filter.status = status;
  if (search) {
    const rx = new RegExp(search.trim(), 'i');
    filter.$or = [{ name: rx }, { location: rx }, { developer: rx }, { microMarket: rx }, { projectCode: rx }];
  }
  const items = await Project.find(filter).sort({ createdAt: -1 }).lean();
  return { items };
}

export async function createProject(ownerId, payload) {
  const projectCode = await generateEntityCode(ownerId, 'PRJ');
  const doc = await Project.create({
    owner: ownerId,
    projectCode,
    name: payload.name.trim(),
    developer: payload.developer || '',
    location: payload.location.trim(),
    microMarket: payload.microMarket || '',
    propertyTypes: Array.isArray(payload.propertyTypes)
      ? payload.propertyTypes
      : String(payload.propertyTypes || '').split(',').map((s) => s.trim()).filter(Boolean),
    priceRange: payload.priceRange || '',
    sizeRange: payload.sizeRange || '',
    reraNumber: payload.reraNumber || '',
    possessionStatus: payload.possessionStatus || 'Under Construction',
    commissionPercent: Number(payload.commissionPercent) || 2,
    description: payload.description || '',
    status: payload.status || 'Active',
  });

  await recordActivity({
    owner: ownerId,
    entityId: doc.projectCode,
    entityRef: doc._id,
    entityType: 'Project',
    eventType: 'PROJECT_CREATED',
    title: `Project Added: ${doc.name}`,
    description: `${doc.location}${doc.priceRange ? ` • ${doc.priceRange}` : ''}`,
  });

  return doc;
}

export async function updateProject(ownerId, id, payload) {
  const doc = await Project.findOne({ owner: ownerId, _id: id });
  if (!doc) {
    const err = new Error('Project not found.');
    err.statusCode = 404;
    throw err;
  }
  const fields = [
    'name', 'developer', 'location', 'microMarket', 'priceRange',
    'sizeRange', 'reraNumber', 'possessionStatus', 'commissionPercent', 'description', 'status',
  ];
  for (const f of fields) {
    if (payload[f] !== undefined) doc[f] = payload[f];
  }
  if (payload.propertyTypes !== undefined) {
    doc.propertyTypes = Array.isArray(payload.propertyTypes)
      ? payload.propertyTypes
      : String(payload.propertyTypes).split(',').map((s) => s.trim()).filter(Boolean);
  }
  await doc.save();
  return doc;
}

export async function deleteProject(ownerId, id) {
  const res = await Project.deleteOne({ owner: ownerId, _id: id });
  if (!res.deletedCount) {
    const err = new Error('Project not found.');
    err.statusCode = 404;
    throw err;
  }
  return { deleted: true };
}
