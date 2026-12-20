import Activity from '../models/Activity.js';

export async function listActivities(ownerId, query = {}) {
  const { entityType, search, page = 1, limit = 30 } = query;
  const filter = { owner: ownerId };
  if (entityType && entityType !== 'All') filter.entityType = entityType;
  if (search) {
    const rx = new RegExp(search.trim(), 'i');
    filter.$or = [{ title: rx }, { description: rx }, { entityId: rx }, { relatedProspectId: rx }, { relatedLeadId: rx }];
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 30));

  const [items, total] = await Promise.all([
    Activity.find(filter).sort({ occurredAt: -1 }).skip((pageNum - 1) * limitNum).limit(limitNum).lean(),
    Activity.countDocuments(filter),
  ]);

  return {
    items,
    pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) || 1 },
  };
}
