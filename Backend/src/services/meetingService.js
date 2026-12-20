import Meeting from '../models/Meeting.js';
import Prospect from '../models/Prospect.js';
import Lead from '../models/Lead.js';
import { generateEntityCode } from '../utils/idGenerator.js';
import { getIstParts } from '../utils/dateTime.js';
import { recordActivity } from '../helpers/historyHelper.js';

export async function listMeetings(ownerId, query = {}) {
  const { status, startDate, endDate, search } = query;
  const filter = { owner: ownerId };
  if (status && status !== 'All') filter.status = status;
  if (startDate || endDate) {
    filter.scheduledAt = {};
    if (startDate) filter.scheduledAt.$gte = new Date(startDate);
    if (endDate) filter.scheduledAt.$lte = new Date(endDate);
  }
  if (search) {
    const rx = new RegExp(search.trim(), 'i');
    filter.$or = [{ title: rx }, { clientName: rx }, { projectName: rx }, { location: rx }];
  }
  const items = await Meeting.find(filter).sort({ scheduledAt: 1 }).lean();
  return { items };
}

export async function createMeeting(ownerId, payload) {
  let entityCode = '';
  let clientName = payload.clientName || '';
  let clientPhone = payload.clientPhone || '';
  let relatedProspectId = null;
  let relatedLeadId = null;

  if (payload.entityRef && payload.entityType && payload.entityType !== 'Internal') {
    const Model = payload.entityType === 'Lead' ? Lead : Prospect;
    const target = await Model.findOne({ owner: ownerId, _id: payload.entityRef }).lean();
    if (target) {
      entityCode = payload.entityType === 'Lead' ? target.leadId : target.prospectId;
      clientName = target.name;
      clientPhone = target.phone;
      relatedProspectId = target.prospectId;
      relatedLeadId = payload.entityType === 'Lead' ? target.leadId : target.convertedLeadId || null;
    }
  }

  const scheduledAt = new Date(payload.scheduledAt);
  const parts = getIstParts(scheduledAt);
  const meetingId = await generateEntityCode(ownerId, 'M');

  const doc = await Meeting.create({
    owner: ownerId,
    meetingId,
    title: payload.title.trim(),
    entityType: payload.entityType || 'Lead',
    entityRef: payload.entityRef || null,
    entityCode,
    clientName,
    clientPhone,
    projectRef: payload.projectRef || null,
    projectName: payload.projectName || '',
    meetingType: payload.meetingType || 'In-Person',
    location: payload.location || '',
    scheduledAt,
    endAt: payload.endAt ? new Date(payload.endAt) : new Date(scheduledAt.getTime() + 60 * 60 * 1000),
    scheduledDateKey: parts.dateKey,
    status: payload.status || 'Scheduled',
    agenda: payload.agenda || '',
    notes: payload.notes || '',
  });

  await recordActivity({
    owner: ownerId,
    entityId: doc.meetingId,
    entityRef: doc._id,
    entityType: 'Meeting',
    relatedProspectId,
    relatedLeadId,
    eventType: 'MEETING_SCHEDULED',
    title: `Meeting Scheduled: ${doc.title}`,
    description: `${clientName || 'Internal'}${doc.location ? ` at ${doc.location}` : ''}`,
  });

  return doc;
}

export async function updateMeeting(ownerId, id, payload) {
  const doc = await Meeting.findOne({ owner: ownerId, _id: id });
  if (!doc) {
    const err = new Error('Meeting not found.');
    err.statusCode = 404;
    throw err;
  }

  const fields = ['title', 'projectName', 'meetingType', 'location', 'status', 'agenda', 'outcome', 'notes'];
  for (const f of fields) {
    if (payload[f] !== undefined) doc[f] = payload[f];
  }
  if (payload.scheduledAt) {
    doc.scheduledAt = new Date(payload.scheduledAt);
    doc.scheduledDateKey = getIstParts(doc.scheduledAt).dateKey;
  }
  if (payload.endAt) doc.endAt = new Date(payload.endAt);

  await doc.save();

  await recordActivity({
    owner: ownerId,
    entityId: doc.meetingId,
    entityRef: doc._id,
    entityType: 'Meeting',
    relatedLeadId: doc.entityType === 'Lead' ? doc.entityCode : null,
    relatedProspectId: doc.entityType === 'Prospect' ? doc.entityCode : null,
    eventType: `MEETING_${doc.status.toUpperCase()}`,
    title: `Meeting ${doc.status}: ${doc.title}`,
    description: doc.outcome || doc.notes || doc.location,
  });

  return doc;
}

export async function deleteMeeting(ownerId, id) {
  const res = await Meeting.deleteOne({ owner: ownerId, _id: id });
  if (!res.deletedCount) {
    const err = new Error('Meeting not found.');
    err.statusCode = 404;
    throw err;
  }
  return { deleted: true };
}
