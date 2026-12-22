import DailyReport from '../models/DailyReport.js';
import Prospect from '../models/Prospect.js';
import Lead from '../models/Lead.js';
import FollowUp from '../models/FollowUp.js';
import Meeting from '../models/Meeting.js';
import SiteVisit from '../models/SiteVisit.js';
import Deal from '../models/Deal.js';
import { getIstDayBounds, getIstParts } from '../utils/dateTime.js';
import { getOrCreateSettings } from './settingsService.js';
import { recordActivity } from '../helpers/historyHelper.js';
import { createProspect, convertProspectToLead } from './prospectService.js';
import { createFollowUp } from './followUpService.js';

const VALID_SOURCES = new Set([
  'Website',
  'Reference',
  'Ads',
  'Walk-in',
  'Broker Network',
  'Cold Call',
  'Portal',
  'Import',
  'Other',
]);

const VALID_FOLLOWUP_TYPES = new Set(['Call', 'WhatsApp', 'Meeting', 'Site Visit', 'Email', 'Message']);

export async function computeAutoMetricsForDay(ownerId, dateKey) {
  const { start, end } = getIstDayBounds(dateKey);

  const [newProspects, leadConversions, followUpsCompleted, meetingsCompleted, siteVisitsCompleted, dealsClosed] =
    await Promise.all([
      Prospect.countDocuments({ owner: ownerId, createdDateKey: dateKey }),
      Lead.countDocuments({ owner: ownerId, convertedDateKey: dateKey }),
      FollowUp.countDocuments({ owner: ownerId, status: 'Completed', completedAt: { $gte: start, $lte: end } }),
      Meeting.countDocuments({ owner: ownerId, scheduledDateKey: dateKey, status: { $in: ['Completed', 'Confirmed', 'Scheduled'] } }),
      SiteVisit.countDocuments({ owner: ownerId, scheduledDateKey: dateKey, status: 'Completed' }),
      Deal.countDocuments({ owner: ownerId, closedDateKey: dateKey, status: 'Won' }),
    ]);

  return {
    newProspects,
    leadConversions,
    followUpsCompleted,
    meetingsCompleted,
    siteVisitsCompleted,
    dealsClosed,
  };
}

export async function getDailyReport(ownerId, dateKeyInput) {
  const todayParts = getIstParts(dateKeyInput ? new Date(`${dateKeyInput}T12:00:00+05:30`) : new Date());
  const dateKey = dateKeyInput || todayParts.dateKey;
  const settings = await getOrCreateSettings(ownerId);
  const autoMetrics = await computeAutoMetricsForDay(ownerId, dateKey);

  let report = await DailyReport.findOne({ owner: ownerId, dateKey });
  const isWorkingDay = settings.workingDays.includes(todayParts.shortWeekday);
  const targetMin = settings.dailyProspectTargetMin || 4;
  const targetMax = settings.dailyProspectTargetMax || 5;

  if (!report) {
    const initialCalls = autoMetrics.followUpsCompleted + autoMetrics.newProspects;
    report = await DailyReport.create({
      owner: ownerId,
      dateKey,
      weekday: todayParts.weekday,
      isWorkingDay,
      prospectTargetMin: targetMin,
      prospectTargetMax: targetMax,
      callsTarget: 15,
      reportedTotalProspects: 0,
      prospectEntries: [],
      metrics: {
        calls: initialCalls,
        ...autoMetrics,
      },
      dailyTargetAchieved: autoMetrics.newProspects >= targetMin,
      dailyCallsAchieved: initialCalls >= 15,
      checklist: {
        dailyCallsDone: initialCalls >= 15,
        newProspectsAdded: autoMetrics.newProspects >= targetMin,
        followUpsCompleted: autoMetrics.followUpsCompleted > 0,
        meetingsScheduled: autoMetrics.meetingsCompleted > 0,
        siteVisitsDone: autoMetrics.siteVisitsCompleted > 0,
      },
      status: 'Draft',
    });
  } else {
    report.metrics.newProspects = autoMetrics.newProspects;
    report.metrics.leadConversions = autoMetrics.leadConversions;
    report.metrics.followUpsCompleted = autoMetrics.followUpsCompleted;
    report.metrics.meetingsCompleted = autoMetrics.meetingsCompleted;
    report.metrics.siteVisitsCompleted = autoMetrics.siteVisitsCompleted;
    report.metrics.dealsClosed = autoMetrics.dealsClosed;
    report.dailyTargetAchieved = autoMetrics.newProspects >= report.prospectTargetMin;
    report.dailyCallsAchieved = (report.metrics.calls || 0) >= (report.callsTarget || 15);
    await report.save();
  }

  const createdTodayProspects = await Prospect.find({ owner: ownerId, createdDateKey: dateKey })
    .select('prospectId name phone propertyType projectName location preferredLocation budget source status temperature convertedLead convertedLeadId notes createdAt')
    .sort({ createdAt: -1 })
    .lean();

  const reportObj = typeof report.toObject === 'function' ? report.toObject() : report;
  return {
    ...reportObj,
    createdTodayProspects,
    createdTodayCount: createdTodayProspects.length,
  };
}

export async function submitDailyReport(ownerId, payload) {
  const todayKey = getIstParts(new Date()).dateKey;
  const dateKey = payload.dateKey || todayKey;
  await getDailyReport(ownerId, dateKey);
  const report = await DailyReport.findOne({ owner: ownerId, dateKey });

  const countViaTodayCreation = Boolean(payload.countViaTodayCreation);
  const hasProspectEntries = Array.isArray(payload.prospectEntries);
  const entries = hasProspectEntries ? payload.prospectEntries : [];
  const createdTodayCount = await Prospect.countDocuments({ owner: ownerId, createdDateKey: dateKey });
  const totalProspectsRaw = countViaTodayCreation
    ? createdTodayCount
    : payload.totalProspects !== undefined
    ? Number(payload.totalProspects)
    : entries.length;
  const totalProspects = Number.isNaN(totalProspectsRaw) ? 0 : Math.max(0, Math.floor(totalProspectsRaw));

  // Strict count match validation only when NOT using "Count via Today's Created Prospects"
  if (!countViaTodayCreation && (hasProspectEntries || payload.totalProspects !== undefined)) {
    if (entries.length > totalProspects) {
      const err = new Error(
        `Missing element / count mismatch: Total Prospects is ${totalProspects}, but you added ${entries.length} prospect(s). Please fill Total Prospects as ${entries.length} or remove ${entries.length - totalProspects} prospect(s).`
      );
      err.statusCode = 400;
      throw err;
    }
    if (entries.length < totalProspects) {
      const err = new Error(
        `Missing prospect entries: Total Prospects is ${totalProspects}, but only ${entries.length} prospect(s) were added. Please add ${totalProspects - entries.length} more prospect(s) or set Total Prospects to ${entries.length}.`
      );
      err.statusCode = 400;
      throw err;
    }
  }

  // Validate each prospect entry before creating any records
  for (let i = 0; i < entries.length; i += 1) {
    const row = entries[i] || {};
    if (!String(row.name || '').trim()) {
      const err = new Error(`Prospect #${i + 1}: Prospect Name is required.`);
      err.statusCode = 400;
      throw err;
    }
    if (!String(row.phone || '').trim()) {
      const err = new Error(`Prospect #${i + 1} (${row.name}): Contact / Phone number is required.`);
      err.statusCode = 400;
      throw err;
    }
    if (row.nextFollowUpAt) {
      const parsedDate = new Date(row.nextFollowUpAt);
      if (Number.isNaN(parsedDate.getTime())) {
        const err = new Error(`Prospect #${i + 1} (${row.name}): Next Follow-up date/time is invalid.`);
        err.statusCode = 400;
        throw err;
      }
    }
  }

  const entryCreatedAt = dateKey === todayKey ? new Date() : new Date(`${dateKey}T12:00:00+05:30`);
  const processedEntries = [];
  let prospectsCreated = 0;
  let leadsConverted = 0;
  let followUpsCreated = 0;

  for (const raw of entries) {
    const cleanName = String(raw.name || '').trim();
    const cleanPhone = String(raw.phone || '').trim();
    const cleanPropertyType = String(raw.propertyType || 'Plot').trim() || 'Plot';
    const cleanProjectName = String(raw.projectName || '').trim();
    const cleanLocation = String(raw.location || '').trim();
    const cleanBudget = String(raw.budget || '').trim();
    const cleanSource = VALID_SOURCES.has(raw.source) ? raw.source : 'Cold Call';
    const cleanFollowUpType = VALID_FOLLOWUP_TYPES.has(raw.followUpType) ? raw.followUpType : 'Call';
    const cleanNotes = String(raw.notes || '').trim();
    const isLead = Boolean(raw.isLead);
    const leadType = ['Hot', 'Warm', 'Cold'].includes(raw.leadType) ? raw.leadType : 'Hot';
    const nextFollowUpDate = raw.nextFollowUpAt ? new Date(raw.nextFollowUpAt) : null;

    let prospectDoc = null;
    let leadDoc = null;
    let followUpDoc = null;

    // Reuse already-synced prospect if editing/resubmitting today's daily report
    if (raw.prospectRef) {
      prospectDoc = await Prospect.findOne({ owner: ownerId, _id: raw.prospectRef });
    }

    if (!prospectDoc) {
      prospectDoc = await createProspect(
        ownerId,
        {
          name: cleanName,
          phone: cleanPhone,
          propertyType: cleanPropertyType,
          projectName: cleanProjectName,
          location: cleanLocation,
          preferredLocation: cleanLocation,
          budget: cleanBudget,
          source: cleanSource,
          temperature: isLead ? leadType : 'Warm',
          status: 'Contacted',
          notes: cleanNotes,
          createdAt: entryCreatedAt,
        },
        { allowDuplicate: true, actionSource: 'daily_report' }
      );
      prospectsCreated += 1;
    }

    // Check existing lead link or convert Prospect -> Lead if isLead is checked
    if (raw.leadRef) {
      leadDoc = await Lead.findOne({ owner: ownerId, _id: raw.leadRef });
    } else if (prospectDoc.convertedLead) {
      leadDoc = await Lead.findOne({ owner: ownerId, _id: prospectDoc.convertedLead });
    }

    if (isLead && !leadDoc) {
      const converted = await convertProspectToLead(ownerId, prospectDoc._id, {
        leadType,
        budget: cleanBudget,
        preferredLocation: cleanLocation,
        projectName: cleanProjectName,
        qualificationReason: 'Marked as Lead in Daily Report',
        nextFollowUpAt: nextFollowUpDate,
        notes: cleanNotes,
      });
      prospectDoc = converted.prospect;
      leadDoc = converted.lead;
      if (nextFollowUpDate) {
        leadDoc.status = 'Follow-up';
        leadDoc.nextFollowUpAt = nextFollowUpDate;
        await leadDoc.save();
      }
      leadsConverted += 1;
    }

    // Create Follow-up if Next Follow-up date/time is filled and not already created
    if (raw.followUpRef) {
      followUpDoc = await FollowUp.findOne({ owner: ownerId, _id: raw.followUpRef });
    }

    if (nextFollowUpDate && !followUpDoc) {
      const targetEntityType = leadDoc ? 'Lead' : 'Prospect';
      const targetEntityRef = leadDoc ? leadDoc._id : prospectDoc._id;
      followUpDoc = await createFollowUp(ownerId, {
        entityType: targetEntityType,
        entityRef: targetEntityRef,
        followUpType: cleanFollowUpType,
        scheduledAt: nextFollowUpDate,
        notes: cleanNotes || `Scheduled from Daily Report (${dateKey})`,
      });
      followUpsCreated += 1;
    }

    processedEntries.push({
      name: cleanName,
      phone: cleanPhone,
      propertyType: cleanPropertyType,
      projectName: cleanProjectName,
      location: cleanLocation,
      budget: cleanBudget,
      source: cleanSource,
      nextFollowUpAt: nextFollowUpDate,
      followUpType: cleanFollowUpType,
      notes: cleanNotes,
      isLead: Boolean(isLead || leadDoc),
      leadType,
      prospectRef: prospectDoc._id,
      prospectId: prospectDoc.prospectId,
      leadRef: leadDoc ? leadDoc._id : null,
      leadId: leadDoc ? leadDoc.leadId : '',
      followUpRef: followUpDoc ? followUpDoc._id : null,
      followUpId: followUpDoc ? followUpDoc.followUpId : '',
    });
  }

  // Recompute live DB metrics after prospect/lead/follow-up creation
  const autoMetrics = await computeAutoMetricsForDay(ownerId, dateKey);
  report.metrics.newProspects = autoMetrics.newProspects;
  report.metrics.leadConversions = autoMetrics.leadConversions;
  report.metrics.followUpsCompleted = autoMetrics.followUpsCompleted;
  report.metrics.meetingsCompleted = autoMetrics.meetingsCompleted;
  report.metrics.siteVisitsCompleted = autoMetrics.siteVisitsCompleted;
  report.metrics.dealsClosed = autoMetrics.dealsClosed;

  if (payload.calls !== undefined) report.metrics.calls = Math.max(0, Number(payload.calls) || 0);
  if (payload.callsTarget !== undefined) report.callsTarget = Math.max(1, Number(payload.callsTarget) || 15);
  report.reportedTotalProspects = countViaTodayCreation ? autoMetrics.newProspects : totalProspects;
  if (hasProspectEntries) {
    report.prospectEntries = processedEntries;
  }

  report.dailyTargetAchieved = report.metrics.newProspects >= report.prospectTargetMin;
  report.dailyCallsAchieved = (report.metrics.calls || 0) >= (report.callsTarget || 15);

  if (payload.checklist) {
    report.checklist = {
      ...report.checklist.toObject(),
      ...payload.checklist,
      dailyCallsDone: Boolean(payload.checklist.dailyCallsDone || report.dailyCallsAchieved),
      newProspectsAdded: Boolean(payload.checklist.newProspectsAdded || report.dailyTargetAchieved),
    };
  }
  if (payload.dailyRemarks !== undefined) report.dailyRemarks = String(payload.dailyRemarks).trim();
  if (payload.tomorrowsPlan !== undefined) report.tomorrowsPlan = String(payload.tomorrowsPlan).trim();

  report.status = 'Submitted';
  report.submittedAt = new Date();
  await report.save();

  await recordActivity({
    owner: ownerId,
    entityId: `DR-${dateKey}`,
    entityRef: report._id,
    entityType: 'DailyReport',
    eventType: 'DAILY_REPORT_SUBMITTED',
    title: `Daily Report Submitted (${dateKey})`,
    description: `Calls: ${report.metrics.calls}/${report.callsTarget}, Prospects: ${report.metrics.newProspects}/${report.prospectTargetMin} (Added: ${prospectsCreated}), Leads Converted: ${leadsConverted}, Follow-ups Scheduled: ${followUpsCreated}`,
  });

  return {
    ...report.toObject(),
    syncSummary: {
      prospectsCreated,
      leadsConverted,
      followUpsCreated,
    },
  };
}

export async function listDailyReports(ownerId, limit = 30) {
  const items = await DailyReport.find({ owner: ownerId })
    .sort({ dateKey: -1 })
    .limit(Math.min(90, Number(limit) || 30))
    .lean();
  return { items };
}
