import Deal from '../models/Deal.js';
import Lead from '../models/Lead.js';
import { generateEntityCode } from '../utils/idGenerator.js';
import { getIstParts } from '../utils/dateTime.js';
import { recordActivity, recordAudit } from '../helpers/historyHelper.js';

export async function listDeals(ownerId, query = {}) {
  const { status, search } = query;
  const filter = { owner: ownerId };
  if (status && status !== 'All') filter.status = status;
  if (search) {
    const rx = new RegExp(search.trim(), 'i');
    filter.$or = [{ clientName: rx }, { projectName: rx }, { dealId: rx }, { leadId: rx }];
  }

  const items = await Deal.find(filter).sort({ createdAt: -1 }).lean();

  const summary = {
    totalDeals: items.length,
    wonDeals: items.filter((d) => d.status === 'Won').length,
    inProgressDeals: items.filter((d) => ['Negotiation', 'In Progress', 'Booked'].includes(d.status)).length,
    lostDeals: items.filter((d) => d.status === 'Lost').length,
    totalDealValue: items.filter((d) => d.status === 'Won').reduce((acc, d) => acc + (d.dealValue || 0), 0),
    totalRevenueReceived: items.reduce((acc, d) => acc + (d.actualRevenueReceived || 0), 0),
  };

  return { items, summary };
}

export async function createDeal(ownerId, payload, ipAddress = '') {
  const lead = await Lead.findOne({ owner: ownerId, _id: payload.leadRef });
  if (!lead) {
    const err = new Error('Linked lead not found.');
    err.statusCode = 404;
    throw err;
  }

  const dealId = await generateEntityCode(ownerId, 'D');
  const status = payload.status || 'In Progress';
  const closedAt = status === 'Won' ? new Date() : null;
  const closedDateKey = closedAt ? getIstParts(closedAt).dateKey : '';

  const deal = await Deal.create({
    owner: ownerId,
    dealId,
    leadRef: lead._id,
    leadId: lead.leadId,
    prospectRef: lead.prospectRef,
    prospectId: lead.prospectId,
    clientName: lead.name,
    clientPhone: lead.phone,
    projectRef: payload.projectRef || lead.projectRef || null,
    projectName: payload.projectName.trim(),
    unitDetails: payload.unitDetails || '',
    dealValue: Number(payload.dealValue) || 0,
    commissionAmount: Number(payload.commissionAmount) || 0,
    actualRevenueReceived: Number(payload.actualRevenueReceived) || 0,
    paymentStatus: payload.paymentStatus || 'Pending',
    bookingDate: payload.bookingDate ? new Date(payload.bookingDate) : null,
    expectedClosingDate: payload.expectedClosingDate ? new Date(payload.expectedClosingDate) : null,
    closedAt,
    closedDateKey,
    status,
    notes: payload.notes || '',
  });

  if (status === 'Won') {
    lead.status = 'Won';
    await lead.save();
  } else if (status === 'Negotiation' || status === 'In Progress') {
    lead.status = 'Negotiation';
    await lead.save();
  }

  await recordActivity({
    owner: ownerId,
    entityId: deal.dealId,
    entityRef: deal._id,
    entityType: 'Deal',
    relatedProspectId: lead.prospectId,
    relatedLeadId: lead.leadId,
    relatedDealId: deal.dealId,
    eventType: 'DEAL_CREATED',
    title: `Deal ${deal.dealId} Created (${deal.status})`,
    description: `${deal.clientName} — ${deal.projectName} • Value ₹${deal.dealValue.toLocaleString('en-IN')}`,
  });

  await recordAudit({
    owner: ownerId,
    entityType: 'Deal',
    entityId: deal.dealId,
    action: 'CREATE',
    after: deal.toObject(),
    ipAddress,
  });

  return deal;
}

export async function updateDeal(ownerId, id, payload, ipAddress = '') {
  const deal = await Deal.findOne({ owner: ownerId, _id: id });
  if (!deal) {
    const err = new Error('Deal not found.');
    err.statusCode = 404;
    throw err;
  }

  const before = deal.toObject();
  const fields = [
    'projectName', 'unitDetails', 'dealValue', 'commissionAmount',
    'actualRevenueReceived', 'paymentStatus', 'status', 'notes',
  ];
  for (const f of fields) {
    if (payload[f] !== undefined) deal[f] = payload[f];
  }
  if (payload.bookingDate) deal.bookingDate = new Date(payload.bookingDate);
  if (payload.expectedClosingDate) deal.expectedClosingDate = new Date(payload.expectedClosingDate);

  if (deal.status === 'Won' && !deal.closedAt) {
    deal.closedAt = new Date();
    deal.closedDateKey = getIstParts(deal.closedAt).dateKey;
    await Lead.findByIdAndUpdate(deal.leadRef, { status: 'Won' });
  } else if (deal.status === 'Lost') {
    await Lead.findByIdAndUpdate(deal.leadRef, { status: 'Lost' });
  }

  await deal.save();

  await recordActivity({
    owner: ownerId,
    entityId: deal.dealId,
    entityRef: deal._id,
    entityType: 'Deal',
    relatedProspectId: deal.prospectId,
    relatedLeadId: deal.leadId,
    relatedDealId: deal.dealId,
    eventType: 'DEAL_UPDATED',
    title: `Deal ${deal.dealId} Updated (${deal.status})`,
    description: `${deal.projectName} • Payment: ${deal.paymentStatus} • Revenue ₹${(deal.actualRevenueReceived || 0).toLocaleString('en-IN')}`,
  });

  await recordAudit({
    owner: ownerId,
    entityType: 'Deal',
    entityId: deal.dealId,
    action: 'UPDATE',
    before,
    after: deal.toObject(),
    ipAddress,
  });

  return deal;
}

export async function deleteDeal(ownerId, id, ipAddress = '') {
  const deal = await Deal.findOne({ owner: ownerId, _id: id });
  if (!deal) {
    const err = new Error('Deal not found.');
    err.statusCode = 404;
    throw err;
  }
  await Deal.deleteOne({ _id: deal._id });
  await recordAudit({
    owner: ownerId,
    entityType: 'Deal',
    entityId: deal.dealId,
    action: 'DELETE',
    before: deal.toObject(),
    ipAddress,
  });
  return { deleted: true };
}
