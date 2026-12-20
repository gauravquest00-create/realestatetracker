import mongoose from 'mongoose';
import SiteVisit from '../models/SiteVisit.js';
import Prospect from '../models/Prospect.js';
import Lead from '../models/Lead.js';
import Activity from '../models/Activity.js';
import { generateEntityCode } from '../utils/idGenerator.js';
import { getIstParts } from '../utils/dateTime.js';
import { recordActivity } from '../helpers/historyHelper.js';

export async function listSiteVisits(ownerId, query = {}) {
  const { status, search, weekendOnly } = query;
  const filter = { owner: ownerId };
  if (status && status !== 'All') filter.status = status;
  if (weekendOnly === 'true') filter.isWeekendVisit = true;
  if (search) {
    const rx = new RegExp(search.trim(), 'i');
    filter.$or = [{ clientName: rx }, { projectName: rx }, { visitId: rx }, { location: rx }];
  }
  const items = await SiteVisit.find(filter).sort({ scheduledAt: -1 }).lean();
  return { items };
}

export async function getSiteVisitDetail(ownerId, idOrCode) {
  const query = mongoose.Types.ObjectId.isValid(idOrCode)
    ? { owner: ownerId, _id: idOrCode }
    : { owner: ownerId, visitId: idOrCode };

  const siteVisit = await SiteVisit.findOne(query).lean();
  if (!siteVisit) {
    const err = new Error('Site visit not found.');
    err.statusCode = 404;
    throw err;
  }

  const Model = siteVisit.entityType === 'Lead' ? Lead : Prospect;
  const [client, activities] = await Promise.all([
    Model.findOne({ owner: ownerId, _id: siteVisit.entityRef }).lean(),
    Activity.find({
      owner: ownerId,
      $or: [{ entityId: siteVisit.visitId }, { entityRef: siteVisit._id }],
    })
      .sort({ occurredAt: -1 })
      .lean(),
  ]);

  return { siteVisit, client, activities };
}

export async function createSiteVisit(ownerId, payload) {
  const entityType = payload.entityType || 'Lead';
  const Model = entityType === 'Lead' ? Lead : Prospect;
  const target = await Model.findOne({ owner: ownerId, _id: payload.entityRef }).lean();
  if (!target) {
    const err = new Error(`Target ${entityType} not found.`);
    err.statusCode = 404;
    throw err;
  }

  const scheduledAt = new Date(payload.scheduledAt);
  const parts = getIstParts(scheduledAt);
  const isWeekendVisit = parts.weekday === 'Saturday' || parts.weekday === 'Sunday';
  const visitId = await generateEntityCode(ownerId, 'SV');
  const entityCode = entityType === 'Lead' ? target.leadId : target.prospectId;

  const doc = await SiteVisit.create({
    owner: ownerId,
    visitId,
    entityType,
    entityRef: target._id,
    entityCode,
    clientName: target.name,
    clientPhone: target.phone,
    projectRef: payload.projectRef || null,
    projectName: payload.projectName.trim(),
    location: payload.location || target.preferredLocation || '',
    scheduledAt,
    scheduledDateKey: parts.dateKey,
    isWeekendVisit,
    confirmed: Boolean(payload.confirmed),
    status: payload.status || (payload.confirmed ? 'Confirmed' : 'Planned'),
    feedback: payload.feedback || '',
    clientInterestLevel: payload.clientInterestLevel || 'Pending',
    nextAction: payload.nextAction || '',
  });

  if (entityType === 'Lead') {
    await Lead.findByIdAndUpdate(target._id, { status: 'Site Visit' });
  }

  await recordActivity({
    owner: ownerId,
    entityId: doc.visitId,
    entityRef: doc._id,
    entityType: 'SiteVisit',
    relatedProspectId: target.prospectId,
    relatedLeadId: entityType === 'Lead' ? target.leadId : target.convertedLeadId || null,
    eventType: 'SITE_VISIT_PLANNED',
    title: `Site Visit Planned: ${doc.projectName}`,
    description: `${doc.clientName} (${entityCode}) — ${parts.weekday}${isWeekendVisit ? ' (Weekend Visit)' : ''}`,
  });

  return doc;
}

export async function updateSiteVisit(ownerId, id, payload) {
  const doc = await SiteVisit.findOne({ owner: ownerId, _id: id });
  if (!doc) {
    const err = new Error('Site visit not found.');
    err.statusCode = 404;
    throw err;
  }

  const fields = ['projectName', 'location', 'confirmed', 'status', 'feedback', 'clientInterestLevel', 'nextAction'];
  for (const f of fields) {
    if (payload[f] !== undefined) doc[f] = payload[f];
  }
  if (payload.scheduledAt) {
    doc.scheduledAt = new Date(payload.scheduledAt);
    const parts = getIstParts(doc.scheduledAt);
    doc.scheduledDateKey = parts.dateKey;
    doc.isWeekendVisit = parts.weekday === 'Saturday' || parts.weekday === 'Sunday';
  }
  if (doc.status === 'Confirmed') doc.confirmed = true;

  await doc.save();

  await recordActivity({
    owner: ownerId,
    entityId: doc.visitId,
    entityRef: doc._id,
    entityType: 'SiteVisit',
    relatedLeadId: doc.entityType === 'Lead' ? doc.entityCode : null,
    relatedProspectId: doc.entityType === 'Prospect' ? doc.entityCode : null,
    eventType: `SITE_VISIT_${doc.status.toUpperCase()}`,
    title: `Site Visit ${doc.status}: ${doc.projectName}`,
    description: doc.feedback || doc.nextAction || doc.clientName,
  });

  return doc;
}

export async function deleteSiteVisit(ownerId, id) {
  const res = await SiteVisit.deleteOne({ owner: ownerId, _id: id });
  if (!res.deletedCount) {
    const err = new Error('Site visit not found.');
    err.statusCode = 404;
    throw err;
  }
  return { deleted: true };
}
