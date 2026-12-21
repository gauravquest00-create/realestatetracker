import mongoose from 'mongoose';
import Lead from '../models/Lead.js';
import Activity from '../models/Activity.js';
import FollowUp from '../models/FollowUp.js';
import Meeting from '../models/Meeting.js';
import SiteVisit from '../models/SiteVisit.js';
import Deal from '../models/Deal.js';
import { createFollowUp } from './followUpService.js';
import { createMeeting } from './meetingService.js';
import { createSiteVisit } from './siteVisitService.js';
import { recordActivity, recordAudit } from '../helpers/historyHelper.js';

const SCHEDULE_REQUIRED_STATUSES = ['Follow-up', 'Meeting Scheduled', 'Site Visit'];

export async function listLeads(ownerId, query = {}) {
  const { search, leadType, status, page = 1, limit = 20 } = query;
  const filter = { owner: ownerId };
  if (leadType && leadType !== 'All') filter.leadType = leadType;
  if (status && status !== 'All') filter.status = status;
  if (search) {
    const regex = new RegExp(search.trim(), 'i');
    filter.$or = [
      { name: regex },
      { phone: regex },
      { leadId: regex },
      { prospectId: regex },
      { preferredLocation: regex },
    ];
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [items, total, counts] = await Promise.all([
    Lead.find(filter).sort({ convertedAt: -1 }).skip(skip).limit(limitNum).lean(),
    Lead.countDocuments(filter),
    Lead.aggregate([
      { $match: { owner: new mongoose.Types.ObjectId(ownerId) } },
      { $group: { _id: '$leadType', count: { $sum: 1 } } },
    ]),
  ]);

  const tabCounts = { All: 0, Hot: 0, Warm: 0, Cold: 0 };
  for (const row of counts) {
    tabCounts[row._id] = row.count;
    tabCounts.All += row.count;
  }

  return {
    items,
    tabCounts,
    pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) || 1 },
  };
}

export async function getLeadDetail(ownerId, idOrCode) {
  const query = mongoose.Types.ObjectId.isValid(idOrCode)
    ? { owner: ownerId, _id: idOrCode }
    : { owner: ownerId, leadId: idOrCode };

  const lead = await Lead.findOne(query)
    .populate('prospectRef', 'prospectId createdAt source status')
    .populate('projectRef', 'name location projectCode')
    .lean();

  if (!lead) {
    const err = new Error('Lead not found.');
    err.statusCode = 404;
    throw err;
  }

  const [activities, followUps, meetings, siteVisits, deals] = await Promise.all([
    Activity.find({
      owner: ownerId,
      $or: [
        { relatedLeadId: lead.leadId },
        { relatedProspectId: lead.prospectId },
        { entityId: lead.leadId },
      ],
    })
      .sort({ occurredAt: -1 })
      .lean(),
    FollowUp.find({ owner: ownerId, entityRef: lead._id }).sort({ scheduledAt: -1 }).lean(),
    Meeting.find({ owner: ownerId, entityRef: lead._id }).sort({ scheduledAt: -1 }).lean(),
    SiteVisit.find({ owner: ownerId, entityRef: lead._id }).sort({ scheduledAt: -1 }).lean(),
    Deal.find({ owner: ownerId, leadRef: lead._id }).sort({ createdAt: -1 }).lean(),
  ]);

  return { lead, activities, followUps, meetings, siteVisits, deals };
}

export async function updateLead(ownerId, id, payload, ipAddress = '') {
  const existing = await Lead.findOne({ owner: ownerId, _id: id });
  if (!existing) {
    const err = new Error('Lead not found.');
    err.statusCode = 404;
    throw err;
  }

  // Enforce mandatory date & time when transitioning to Follow-up, Meeting Scheduled, or Site Visit
  if (
    payload.status &&
    payload.status !== existing.status &&
    SCHEDULE_REQUIRED_STATUSES.includes(payload.status) &&
    !payload.scheduledAt
  ) {
    const err = new Error(`Date and time are required before marking a lead as "${payload.status}".`);
    err.statusCode = 400;
    throw err;
  }

  const before = existing.toObject();
  const fields = [
    'name', 'phone', 'email', 'location', 'propertyType', 'budget', 'budgetValue',
    'preferredLocation', 'sizeRequirement', 'buyingPurpose', 'purchaseTimeline',
    'leadType', 'status', 'qualificationReason', 'nextFollowUpAt', 'projectName', 'projectRef', 'notes',
    'budgetMin', 'budgetMax', 'currentResidency', 'fundingMode', 'loanPreApproved',
    'sizeMin', 'sizeMax', 'sizeUnit', 'bhkConfig', 'facingPreference', 'floorPreference',
    'possessionPreference', 'additionalRequirements',
  ];
  for (const f of fields) {
    if (payload[f] !== undefined) existing[f] = payload[f];
  }
  await existing.save();

  await recordActivity({
    owner: ownerId,
    entityId: existing.leadId,
    entityRef: existing._id,
    entityType: 'Lead',
    relatedProspectId: existing.prospectId,
    relatedLeadId: existing.leadId,
    eventType: 'LEAD_UPDATED',
    title: 'Lead Updated',
    description: `Lead status: ${existing.status} • Priority: ${existing.leadType}`,
  });

  await recordAudit({
    owner: ownerId,
    entityType: 'Lead',
    entityId: existing.leadId,
    action: 'UPDATE',
    before,
    after: existing.toObject(),
    ipAddress,
  });

  return existing;
}

export async function scheduleLeadStage(ownerId, id, payload, ipAddress = '') {
  const lead = await Lead.findOne({ owner: ownerId, _id: id });
  if (!lead) {
    const err = new Error('Lead not found.');
    err.statusCode = 404;
    throw err;
  }

  const { targetStatus, scheduledAt } = payload;
  if (!SCHEDULE_REQUIRED_STATUSES.includes(targetStatus)) {
    const err = new Error('Invalid scheduled stage.');
    err.statusCode = 400;
    throw err;
  }
  if (!scheduledAt || Number.isNaN(new Date(scheduledAt).getTime())) {
    const err = new Error(`Valid date & time are required to mark lead as "${targetStatus}".`);
    err.statusCode = 400;
    throw err;
  }

  let createdRecord = null;
  if (targetStatus === 'Follow-up') {
    createdRecord = await createFollowUp(ownerId, {
      entityType: 'Lead',
      entityRef: lead._id,
      followUpType: payload.followUpType || 'Call',
      scheduledAt,
      notes: payload.notes || '',
    });
  } else if (targetStatus === 'Meeting Scheduled') {
    createdRecord = await createMeeting(ownerId, {
      title: payload.title || `Meeting with ${lead.name}`,
      entityType: 'Lead',
      entityRef: lead._id,
      projectName: payload.projectName || '',
      meetingType: payload.meetingType || 'In-Person',
      location: payload.location || lead.preferredLocation || '',
      scheduledAt,
      agenda: payload.notes || '',
    });
  } else if (targetStatus === 'Site Visit') {
    if (!payload.projectName || !String(payload.projectName).trim()) {
      const err = new Error('Project name is required when scheduling a Site Visit.');
      err.statusCode = 400;
      throw err;
    }
    createdRecord = await createSiteVisit(ownerId, {
      entityType: 'Lead',
      entityRef: lead._id,
      projectName: payload.projectName.trim(),
      location: payload.location || lead.preferredLocation || '',
      scheduledAt,
      confirmed: Boolean(payload.confirmed),
      nextAction: payload.notes || '',
    });
  }

  const beforeStatus = lead.status;
  lead.status = targetStatus;
  if (targetStatus === 'Follow-up') lead.nextFollowUpAt = new Date(scheduledAt);
  await lead.save();

  await recordAudit({
    owner: ownerId,
    entityType: 'Lead',
    entityId: lead.leadId,
    action: 'SCHEDULE_STAGE',
    before: { status: beforeStatus },
    after: { status: targetStatus, scheduledAt },
    ipAddress,
  });

  return { lead, createdRecord };
}

export async function addLeadNote(ownerId, id, noteText) {
  const lead = await Lead.findOne({ owner: ownerId, _id: id });
  if (!lead) {
    const err = new Error('Lead not found.');
    err.statusCode = 404;
    throw err;
  }
  const clean = String(noteText || '').trim();
  if (!clean) {
    const err = new Error('Note cannot be empty.');
    err.statusCode = 400;
    throw err;
  }
  lead.notes = lead.notes ? `${lead.notes}\n${clean}` : clean;
  await lead.save();

  return recordActivity({
    owner: ownerId,
    entityId: lead.leadId,
    entityRef: lead._id,
    entityType: 'Lead',
    relatedProspectId: lead.prospectId,
    relatedLeadId: lead.leadId,
    eventType: 'NOTE_ADDED',
    title: 'Note Added',
    description: clean,
  });
}
