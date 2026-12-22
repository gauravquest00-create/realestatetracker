import mongoose from 'mongoose';
import Prospect from '../models/Prospect.js';
import Lead from '../models/Lead.js';
import Activity from '../models/Activity.js';
import FollowUp from '../models/FollowUp.js';
import Meeting from '../models/Meeting.js';
import SiteVisit from '../models/SiteVisit.js';
import { generateEntityCode } from '../utils/idGenerator.js';
import { findDuplicateClient, normalizePhone } from '../helpers/duplicateHelper.js';
import { recordActivity, recordAudit } from '../helpers/historyHelper.js';
import { formatIstDisplay, getIstParts } from '../utils/dateTime.js';

export async function listProspects(ownerId, query = {}) {
  const { search, source, status, temperature, lostOnly, page = 1, limit = 20 } = query;
  const filter = { owner: ownerId };
  if (lostOnly === 'true' || status === 'Lost') {
    filter.$or = [{ isLost: true }, { status: 'Lost' }];
  } else {
    filter.isLost = { $ne: true };
    filter.status = { $ne: 'Lost' };
    if (status && status !== 'All') filter.status = status;
  }
  if (source && source !== 'All') filter.source = source;
  if (temperature && temperature !== 'All') filter.temperature = temperature;
  if (search) {
    const regex = new RegExp(search.trim(), 'i');
    const searchOr = [
      { name: regex },
      { phone: regex },
      { prospectId: regex },
      { location: regex },
      { preferredLocation: regex },
      { propertyType: regex },
    ];
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: searchOr }];
      delete filter.$or;
    } else {
      filter.$or = searchOr;
    }
  }

  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [items, total] = await Promise.all([
    Prospect.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum).lean(),
    Prospect.countDocuments(filter),
  ]);

  return {
    items,
    pagination: { page: pageNum, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) || 1 },
  };
}

export async function createProspect(ownerId, payload, options = {}) {
  const { allowDuplicate = false, actionSource = 'user', ipAddress = '' } = options;
  const { prospect: existing, normalizedPhone } = await findDuplicateClient(ownerId, payload.phone);

  if (existing && !allowDuplicate) {
    const err = new Error(
      `Duplicate phone detected: ${existing.name} (${existing.prospectId}) already uses ${existing.phone}. Confirm to create anyway.`
    );
    err.statusCode = 409;
    err.errors = [{ code: 'DUPLICATE_PHONE', existingProspect: existing }];
    throw err;
  }

  const now = payload.createdAt ? new Date(payload.createdAt) : new Date();
  const parts = getIstParts(now);
  const prospectId = await generateEntityCode(ownerId, 'P');

  const prospect = await Prospect.create({
    owner: ownerId,
    prospectId,
    name: payload.name.trim(),
    phone: payload.phone.trim(),
    normalizedPhone,
    email: payload.email ? payload.email.trim().toLowerCase() : '',
    source: payload.source || 'Website',
    location: payload.location || '',
    propertyType: payload.propertyType || 'Plot',
    budget: payload.budget || '',
    budgetValue: Number(payload.budgetValue) || 0,
    budgetMin: payload.budgetMin || '',
    budgetMax: payload.budgetMax || '',
    currentResidency: payload.currentResidency || '',
    fundingMode: payload.fundingMode || 'Not Decided',
    loanPreApproved: payload.loanPreApproved || 'Not Applicable',
    sizeMin: payload.sizeMin || '',
    sizeMax: payload.sizeMax || '',
    sizeUnit: payload.sizeUnit || 'Sq. Yd.',
    bhkConfig: payload.bhkConfig || '',
    facingPreference: payload.facingPreference || 'Any',
    floorPreference: payload.floorPreference || 'Any',
    possessionPreference: payload.possessionPreference || 'Any',
    additionalRequirements: Array.isArray(payload.additionalRequirements)
      ? payload.additionalRequirements.filter((r) => r && (r.label || r.value))
      : [],
    preferredLocation: payload.preferredLocation || payload.location || '',
    sizeRequirement: payload.sizeRequirement || '',
    buyingPurpose: payload.buyingPurpose || 'Not Specified',
    purchaseTimeline: payload.purchaseTimeline || '',
    temperature: payload.temperature || 'Warm',
    status: payload.status || 'New',
    notes: payload.notes || '',
    projectName: payload.projectName ? String(payload.projectName).trim() : '',
    projectRef: payload.projectRef || null,
    createdDateKey: parts.dateKey,
    createdWeekday: parts.weekday,
    createdAt: now,
  });

  await recordActivity({
    owner: ownerId,
    entityId: prospect.prospectId,
    entityRef: prospect._id,
    entityType: 'Prospect',
    relatedProspectId: prospect.prospectId,
    eventType: 'PROSPECT_CREATED',
    title: 'Prospect Created',
    description: `${prospect.name} added via ${prospect.source} (${prospect.propertyType}${prospect.budget ? `, ${prospect.budget}` : ''}).`,
    occurredAt: now,
    actionSource,
  });

  await recordAudit({
    owner: ownerId,
    entityType: 'Prospect',
    entityId: prospect.prospectId,
    action: 'CREATE',
    source: actionSource,
    after: prospect.toObject(),
    ipAddress,
  });

  return prospect;
}

export async function getProspectDetail(ownerId, idOrCode) {
  const query = mongoose.Types.ObjectId.isValid(idOrCode)
    ? { owner: ownerId, _id: idOrCode }
    : { owner: ownerId, prospectId: idOrCode };

  const prospect = await Prospect.findOne(query).populate('projectRef', 'name location projectCode').lean();
  if (!prospect) {
    const err = new Error('Prospect not found.');
    err.statusCode = 404;
    throw err;
  }

  const [activities, followUps, meetings, siteVisits] = await Promise.all([
    Activity.find({
      owner: ownerId,
      $or: [{ relatedProspectId: prospect.prospectId }, { entityId: prospect.prospectId }],
    })
      .sort({ occurredAt: -1 })
      .lean(),
    FollowUp.find({ owner: ownerId, entityRef: prospect._id }).sort({ scheduledAt: -1 }).lean(),
    Meeting.find({ owner: ownerId, entityRef: prospect._id }).sort({ scheduledAt: -1 }).lean(),
    SiteVisit.find({ owner: ownerId, entityRef: prospect._id }).sort({ scheduledAt: -1 }).lean(),
  ]);

  return { prospect, activities, followUps, meetings, siteVisits };
}

export async function updateProspect(ownerId, id, payload, ipAddress = '') {
  const existing = await Prospect.findOne({ owner: ownerId, _id: id });
  if (!existing) {
    const err = new Error('Prospect not found.');
    err.statusCode = 404;
    throw err;
  }

  const before = existing.toObject();
  const fields = [
    'name', 'phone', 'email', 'source', 'location', 'propertyType', 'budget',
    'budgetValue', 'preferredLocation', 'sizeRequirement', 'buyingPurpose',
    'purchaseTimeline', 'temperature', 'status', 'notes', 'projectName', 'projectRef',
    'budgetMin', 'budgetMax', 'currentResidency', 'fundingMode', 'loanPreApproved',
    'sizeMin', 'sizeMax', 'sizeUnit', 'bhkConfig', 'facingPreference', 'floorPreference',
    'possessionPreference', 'additionalRequirements', 'lostReason',
  ];

  const prevStatus = existing.status;
  for (const field of fields) {
    if (payload[field] !== undefined) {
      existing[field] = payload[field];
    }
  }
  if (payload.phone) existing.normalizedPhone = normalizePhone(payload.phone);
  if (payload.status === 'Lost' && prevStatus !== 'Lost') {
    existing.isLost = true;
    existing.lostAt = new Date();
    existing.previousStatus = prevStatus === 'Converted' ? 'New' : prevStatus;
  } else if (payload.status && payload.status !== 'Lost' && existing.isLost) {
    existing.isLost = false;
    existing.lostAt = null;
  }

  await existing.save();

  const responseNote = String(payload.responseNote || payload.statusResponse || '').trim();
  const statusChanged = payload.status && payload.status !== prevStatus;
  if (responseNote) {
    existing.notes = existing.notes
      ? `${existing.notes}\n[${existing.status}] ${responseNote}`
      : `[${existing.status}] ${responseNote}`;
    await existing.save();
  }

  await recordActivity({
    owner: ownerId,
    entityId: existing.prospectId,
    entityRef: existing._id,
    entityType: 'Prospect',
    relatedProspectId: existing.prospectId,
    relatedLeadId: existing.convertedLeadId || null,
    eventType: statusChanged ? 'PROSPECT_STATUS_CHANGED' : 'PROSPECT_UPDATED',
    title: statusChanged ? `Status Changed: ${prevStatus} → ${existing.status}` : 'Requirement / Details Updated',
    description: responseNote
      ? `Client Response / Revert: ${responseNote} (Status: ${existing.status}, Priority: ${existing.temperature})`
      : `Updated prospect profile (${existing.status}, ${existing.temperature}).`,
  });

  await recordAudit({
    owner: ownerId,
    entityType: 'Prospect',
    entityId: existing.prospectId,
    action: 'UPDATE',
    before,
    after: existing.toObject(),
    ipAddress,
  });

  return existing;
}

export async function addProspectNote(ownerId, id, noteText) {
  const prospect = await Prospect.findOne({ owner: ownerId, _id: id });
  if (!prospect) {
    const err = new Error('Prospect not found.');
    err.statusCode = 404;
    throw err;
  }
  const cleanNote = String(noteText || '').trim();
  if (!cleanNote) {
    const err = new Error('Note text cannot be empty.');
    err.statusCode = 400;
    throw err;
  }
  prospect.notes = prospect.notes ? `${prospect.notes}
${cleanNote}` : cleanNote;
  await prospect.save();

  return recordActivity({
    owner: ownerId,
    entityId: prospect.prospectId,
    entityRef: prospect._id,
    entityType: 'Prospect',
    relatedProspectId: prospect.prospectId,
    relatedLeadId: prospect.convertedLeadId || null,
    eventType: 'NOTE_ADDED',
    title: 'Note Added',
    description: cleanNote,
  });
}

export async function convertProspectToLead(ownerId, prospectObjectId, payload = {}, ipAddress = '') {
  const prospect = await Prospect.findOne({ owner: ownerId, _id: prospectObjectId });
  if (!prospect) {
    const err = new Error('Prospect not found.');
    err.statusCode = 404;
    throw err;
  }
  if (prospect.status === 'Converted' && prospect.convertedLead) {
    const err = new Error(`Prospect ${prospect.prospectId} is already converted to Lead ${prospect.convertedLeadId}.`);
    err.statusCode = 409;
    throw err;
  }

  const now = new Date();
  const parts = getIstParts(now);
  const formatted = formatIstDisplay(now);
  const timeLabel = formatted.split('—')[1]?.trim() || '';

  let session = null;
  let useTx = false;
  try {
    session = await mongoose.startSession();
    session.startTransaction();
    useTx = true;
  } catch {
    useTx = false;
  }

  const runConversion = async (txSession) => {
    const leadId = await generateEntityCode(ownerId, 'L', txSession);
    const leadData = {
      owner: ownerId,
      leadId,
      prospectRef: prospect._id,
      prospectId: prospect.prospectId,
      name: prospect.name,
      phone: prospect.phone,
      normalizedPhone: prospect.normalizedPhone,
      email: prospect.email,
      source: prospect.source,
      location: prospect.location,
      propertyType: prospect.propertyType,
      budget: payload.budget || prospect.budget,
      budgetValue: payload.budgetValue !== undefined ? Number(payload.budgetValue) : prospect.budgetValue,
      budgetMin: payload.budgetMin ?? prospect.budgetMin ?? '',
      budgetMax: payload.budgetMax ?? prospect.budgetMax ?? '',
      currentResidency: payload.currentResidency ?? prospect.currentResidency ?? '',
      fundingMode: payload.fundingMode ?? prospect.fundingMode ?? 'Not Decided',
      loanPreApproved: payload.loanPreApproved ?? prospect.loanPreApproved ?? 'Not Applicable',
      sizeMin: payload.sizeMin ?? prospect.sizeMin ?? '',
      sizeMax: payload.sizeMax ?? prospect.sizeMax ?? '',
      sizeUnit: payload.sizeUnit ?? prospect.sizeUnit ?? 'Sq. Yd.',
      bhkConfig: payload.bhkConfig ?? prospect.bhkConfig ?? '',
      facingPreference: payload.facingPreference ?? prospect.facingPreference ?? 'Any',
      floorPreference: payload.floorPreference ?? prospect.floorPreference ?? 'Any',
      possessionPreference: payload.possessionPreference ?? prospect.possessionPreference ?? 'Any',
      additionalRequirements: prospect.additionalRequirements || [],
      preferredLocation: payload.preferredLocation || prospect.preferredLocation,
      sizeRequirement: payload.sizeRequirement || prospect.sizeRequirement,
      buyingPurpose: prospect.buyingPurpose,
      purchaseTimeline: prospect.purchaseTimeline,
      leadType: payload.leadType || prospect.temperature || 'Hot',
      status: 'Active',
      qualificationReason: payload.qualificationReason || 'Qualified buyer requirement verified',
      convertedAt: now,
      convertedDateKey: parts.dateKey,
      convertedWeekday: parts.weekday,
      convertedTimeLabel: timeLabel,
      nextFollowUpAt: payload.nextFollowUpAt ? new Date(payload.nextFollowUpAt) : null,
      projectName: payload.projectName || prospect.projectName || '',
      projectRef: payload.projectRef || prospect.projectRef || null,
      notes: payload.notes ? `${prospect.notes ? `${prospect.notes}
` : ''}${payload.notes}` : prospect.notes,
      documents: prospect.documents || [],
    };

    const [lead] = txSession ? await Lead.create([leadData], { session: txSession }) : [await Lead.create(leadData)];

    prospect.status = 'Converted';
    prospect.convertedLead = lead._id;
    prospect.convertedLeadId = lead.leadId;
    prospect.convertedAt = now;
    await prospect.save(txSession ? { session: txSession } : undefined);

    // Link all prior prospect activities to the newly created Lead ID without overwriting history
    await Activity.updateMany(
      { owner: ownerId, relatedProspectId: prospect.prospectId, relatedLeadId: null },
      { $set: { relatedLeadId: lead.leadId } },
      txSession ? { session: txSession } : undefined
    );

    await recordActivity(
      {
        owner: ownerId,
        entityId: lead.leadId,
        entityRef: lead._id,
        entityType: 'Lead',
        relatedProspectId: prospect.prospectId,
        relatedLeadId: lead.leadId,
        eventType: 'CONVERTED_TO_LEAD',
        title: `Converted from Prospect ${prospect.prospectId} to Lead ${lead.leadId}`,
        description: `Qualified on ${formatted}. Reason: ${lead.qualificationReason}`,
        occurredAt: now,
        metadata: {
          prospectId: prospect.prospectId,
          leadId: lead.leadId,
          qualificationReason: lead.qualificationReason,
          weekday: parts.weekday,
        },
      },
      txSession
    );

    await recordAudit(
      {
        owner: ownerId,
        entityType: 'Lead',
        entityId: lead.leadId,
        action: 'CONVERT_FROM_PROSPECT',
        after: { prospectId: prospect.prospectId, leadId: lead.leadId, convertedAt: now },
        ipAddress,
      },
      txSession
    );

    return { prospect, lead };
  };

  try {
    const result = await runConversion(useTx ? session : null);
    if (useTx && session) {
      await session.commitTransaction();
      session.endSession();
    }
    return result;
  } catch (err) {
    if (useTx && session) {
      try {
        await session.abortTransaction();
      } catch {
        // Standalone MongoDB without replica set fallback
      }
      session.endSession();
      if (String(err.message || '').includes('Transaction numbers are only allowed on a replica set')) {
        return runConversion(null);
      }
    }
    throw err;
  }
}

export async function deleteProspect(ownerId, id, ipAddress = '') {
  const existing = await Prospect.findOne({ owner: ownerId, _id: id });
  if (!existing) {
    const err = new Error('Prospect not found.');
    err.statusCode = 404;
    throw err;
  }
  if (existing.convertedLead) {
    const err = new Error('Converted prospects cannot be deleted to preserve permanent client history.');
    err.statusCode = 400;
    throw err;
  }
  await Prospect.deleteOne({ _id: existing._id });
  await recordAudit({
    owner: ownerId,
    entityType: 'Prospect',
    entityId: existing.prospectId,
    action: 'DELETE',
    before: existing.toObject(),
    ipAddress,
  });
  return { deleted: true, prospectId: existing.prospectId };
}


export async function markLostProspect(ownerId, id, reason = '', ipAddress = '') {
  const existing = await Prospect.findOne({ owner: ownerId, _id: id });
  if (!existing) {
    const err = new Error('Prospect not found.');
    err.statusCode = 404;
    throw err;
  }
  if (existing.status === 'Converted' && existing.convertedLead) {
    const err = new Error('Converted prospects are managed under Leads, not Lost Clients.');
    err.statusCode = 400;
    throw err;
  }

  const before = existing.toObject();
  if (existing.status !== 'Lost') {
    existing.previousStatus = existing.status || 'New';
  }
  existing.status = 'Lost';
  existing.isLost = true;
  existing.lostAt = new Date();
  existing.lostReason = String(reason || '').trim();
  await existing.save();

  await recordActivity({
    owner: ownerId,
    entityId: existing.prospectId,
    entityRef: existing._id,
    entityType: 'Prospect',
    relatedProspectId: existing.prospectId,
    eventType: 'PROSPECT_MOVED_TO_LOST',
    title: 'Moved to Lost Clients',
    description: existing.lostReason ? `Reason: ${existing.lostReason}` : 'Prospect moved to Lost Clients / Recycle bin.',
  });

  await recordAudit({
    owner: ownerId,
    entityType: 'Prospect',
    entityId: existing.prospectId,
    action: 'UPDATE',
    before,
    after: existing.toObject(),
    ipAddress,
  });

  return existing;
}

export async function restoreProspect(ownerId, id, ipAddress = '') {
  const existing = await Prospect.findOne({ owner: ownerId, _id: id });
  if (!existing) {
    const err = new Error('Lost client record not found.');
    err.statusCode = 404;
    throw err;
  }

  const before = existing.toObject();
  const nextStatus = existing.previousStatus && existing.previousStatus !== 'Lost' ? existing.previousStatus : 'New';
  existing.status = nextStatus;
  existing.isLost = false;
  existing.lostAt = null;
  await existing.save();

  await recordActivity({
    owner: ownerId,
    entityId: existing.prospectId,
    entityRef: existing._id,
    entityType: 'Prospect',
    relatedProspectId: existing.prospectId,
    eventType: 'PROSPECT_RESTORED',
    title: 'Restored to Active Prospects',
    description: `Restored from Lost Clients back to Prospects (${nextStatus}).`,
  });

  await recordAudit({
    owner: ownerId,
    entityType: 'Prospect',
    entityId: existing.prospectId,
    action: 'UPDATE',
    before,
    after: existing.toObject(),
    ipAddress,
  });

  return existing;
}
