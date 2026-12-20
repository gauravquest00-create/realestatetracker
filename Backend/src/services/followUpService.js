import mongoose from 'mongoose';
import FollowUp from '../models/FollowUp.js';
import Prospect from '../models/Prospect.js';
import Lead from '../models/Lead.js';
import Activity from '../models/Activity.js';
import { generateEntityCode } from '../utils/idGenerator.js';
import { getIstParts } from '../utils/dateTime.js';
import { recordActivity } from '../helpers/historyHelper.js';

export async function listFollowUps(ownerId, query = {}) {
  const { search, status, scope, page = 1, limit = 25 } = query;
  const now = new Date();
  await FollowUp.updateMany(
    { owner: ownerId, status: { $in: ['Pending', 'Scheduled', 'Confirmed'] }, scheduledAt: { $lt: now } },
    { $set: { status: 'Overdue' } }
  );

  const filter = { owner: ownerId };
  if (status && status !== 'All') filter.status = status;
  if (scope === 'upcoming') {
    filter.status = { $in: ['Pending', 'Confirmed', 'Scheduled'] };
    filter.scheduledAt = { $gte: now };
  } else if (scope === 'overdue') {
    filter.status = 'Overdue';
  }
  if (search) {
    const rx = new RegExp(search.trim(), 'i');
    filter.$or = [{ clientName: rx }, { followUpId: rx }, { entityCode: rx }, { notes: rx }];
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 25));
  const [items, total] = await Promise.all([
    FollowUp.find(filter).sort({ scheduledAt: 1 }).skip((pageNum - 1) * limitNum).limit(limitNum).lean(),
    FollowUp.countDocuments(filter),
  ]);

  return {
    items,
    pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) || 1 },
  };
}

export async function getFollowUpDetail(ownerId, idOrCode) {
  const query = mongoose.Types.ObjectId.isValid(idOrCode)
    ? { owner: ownerId, _id: idOrCode }
    : { owner: ownerId, followUpId: idOrCode };

  const followUp = await FollowUp.findOne(query).lean();
  if (!followUp) {
    const err = new Error('Follow-up not found.');
    err.statusCode = 404;
    throw err;
  }

  const Model = followUp.entityType === 'Lead' ? Lead : Prospect;
  const [client, activities] = await Promise.all([
    Model.findOne({ owner: ownerId, _id: followUp.entityRef }).lean(),
    Activity.find({
      owner: ownerId,
      $or: [{ entityId: followUp.followUpId }, { entityRef: followUp._id }],
    })
      .sort({ occurredAt: -1 })
      .lean(),
  ]);

  return { followUp, client, activities };
}

export async function createFollowUp(ownerId, payload) {
  const Model = payload.entityType === 'Lead' ? Lead : Prospect;
  const target = await Model.findOne({ owner: ownerId, _id: payload.entityRef }).lean();
  if (!target) {
    const err = new Error(`Target ${payload.entityType} not found.`);
    err.statusCode = 404;
    throw err;
  }

  const scheduledAt = new Date(payload.scheduledAt);
  const parts = getIstParts(scheduledAt);
  const followUpId = await generateEntityCode(ownerId, 'F');
  const entityCode = payload.entityType === 'Lead' ? target.leadId : target.prospectId;

  const doc = await FollowUp.create({
    owner: ownerId,
    followUpId,
    entityType: payload.entityType,
    entityRef: target._id,
    entityCode,
    clientName: target.name,
    clientPhone: target.phone,
    followUpType: payload.followUpType || 'Call',
    scheduledAt,
    scheduledDateKey: parts.dateKey,
    status: payload.status || 'Pending',
    notes: payload.notes || '',
  });

  if (payload.entityType === 'Lead') {
    await Lead.findByIdAndUpdate(target._id, { nextFollowUpAt: scheduledAt });
  }

  await recordActivity({
    owner: ownerId,
    entityId: doc.followUpId,
    entityRef: doc._id,
    entityType: 'FollowUp',
    relatedProspectId: target.prospectId,
    relatedLeadId: payload.entityType === 'Lead' ? target.leadId : target.convertedLeadId || null,
    eventType: 'FOLLOWUP_SCHEDULED',
    title: `Follow-up ${doc.followUpType} Scheduled`,
    description: `${doc.clientName} (${entityCode}) — ${doc.notes || 'Scheduled follow-up'}`,
    occurredAt: new Date(),
  });

  return doc;
}

export async function updateFollowUp(ownerId, id, payload) {
  const doc = await FollowUp.findOne({ owner: ownerId, _id: id });
  if (!doc) {
    const err = new Error('Follow-up not found.');
    err.statusCode = 404;
    throw err;
  }

  if (payload.scheduledAt) {
    doc.scheduledAt = new Date(payload.scheduledAt);
    doc.scheduledDateKey = getIstParts(doc.scheduledAt).dateKey;
  }
  if (payload.followUpType) doc.followUpType = payload.followUpType;
  if (payload.status) {
    doc.status = payload.status;
    if (payload.status === 'Completed') doc.completedAt = new Date();
  }
  if (payload.outcome !== undefined) doc.outcome = payload.outcome;
  if (payload.notes !== undefined) doc.notes = payload.notes;

  await doc.save();

  if (doc.entityType === 'Lead' && payload.scheduledAt) {
    await Lead.findByIdAndUpdate(doc.entityRef, { nextFollowUpAt: doc.scheduledAt });
  }

  await recordActivity({
    owner: ownerId,
    entityId: doc.followUpId,
    entityRef: doc._id,
    entityType: 'FollowUp',
    relatedProspectId: doc.entityType === 'Prospect' ? doc.entityCode : null,
    relatedLeadId: doc.entityType === 'Lead' ? doc.entityCode : null,
    eventType: doc.status === 'Completed' ? 'FOLLOWUP_COMPLETED' : doc.status === 'Rescheduled' ? 'FOLLOWUP_RESCHEDULED' : 'FOLLOWUP_UPDATED',
    title: `Follow-up ${doc.status}`,
    description: `${doc.clientName} — ${doc.outcome || doc.notes || doc.followUpType}`,
  });

  return doc;
}

export async function deleteFollowUp(ownerId, id) {
  const res = await FollowUp.deleteOne({ owner: ownerId, _id: id });
  if (!res.deletedCount) {
    const err = new Error('Follow-up not found.');
    err.statusCode = 404;
    throw err;
  }
  return { deleted: true };
}
