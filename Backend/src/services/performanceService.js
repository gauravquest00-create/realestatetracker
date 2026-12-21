import Prospect from '../models/Prospect.js';
import Lead from '../models/Lead.js';
import FollowUp from '../models/FollowUp.js';
import Meeting from '../models/Meeting.js';
import SiteVisit from '../models/SiteVisit.js';
import Deal from '../models/Deal.js';
import Activity from '../models/Activity.js';
import DailyReport from '../models/DailyReport.js';
import WeeklyPerformance from '../models/WeeklyPerformance.js';
import { getIstDayBounds, getIstParts, getOperatingWeekWindow } from '../utils/dateTime.js';
import { getOrCreateSettings } from './settingsService.js';

const clamp = (val, min = 0, max = 100) => Math.max(min, Math.min(max, Math.round(val)));

export async function computeWeeklyPerformance(ownerId, refDate = new Date(), { previousCycle = false, finalize = false } = {}) {
  const settings = await getOrCreateSettings(ownerId);
  const window = getOperatingWeekWindow(refDate, previousCycle);

  const existingSnapshot = await WeeklyPerformance.findOne({ owner: ownerId, weekKey: window.weekKey });
  if (existingSnapshot && existingSnapshot.immutableSnapshot) {
    return existingSnapshot;
  }

  const dayKeys = window.days.map((d) => d.dateKey);

  const [prospects, leads, followUps, meetings, siteVisits, deals, reports] = await Promise.all([
    Prospect.find({ owner: ownerId, createdDateKey: { $in: dayKeys } }).lean(),
    Lead.find({ owner: ownerId, convertedDateKey: { $in: dayKeys } }).lean(),
    FollowUp.find({ owner: ownerId, scheduledAt: { $gte: window.start, $lte: window.end } }).lean(),
    Meeting.find({ owner: ownerId, scheduledAt: { $gte: window.start, $lte: window.end } }).lean(),
    SiteVisit.find({ owner: ownerId, scheduledAt: { $gte: window.start, $lte: window.end } }).lean(),
    Deal.find({ owner: ownerId, status: 'Won', closedAt: { $gte: window.start, $lte: window.end } }).lean(),
    DailyReport.find({ owner: ownerId, dateKey: { $in: dayKeys } }).lean(),
  ]);

  const dailyTargetMin = settings.dailyProspectTargetMin || 4;
  const weeklyMin = settings.weeklyProspectMin || 24;
  const weeklyStretch = settings.weeklyProspectStretch || 30;

  const dailyBreakdown = window.days.map((d) => {
    const dayProspects = prospects.filter((p) => p.createdDateKey === d.dateKey).length;
    const dayLeads = leads.filter((l) => l.convertedDateKey === d.dateKey).length;
    const dayFollowUps = followUps.filter((f) => f.scheduledDateKey === d.dateKey).length;
    const dayFollowUpsDone = followUps.filter((f) => f.scheduledDateKey === d.dateKey && f.status === 'Completed').length;
    const dayMeetings = meetings.filter((m) => m.scheduledDateKey === d.dateKey && m.status !== 'Cancelled').length;
    const daySiteVisits = siteVisits.filter((v) => v.scheduledDateKey === d.dateKey && v.status !== 'Cancelled').length;
    const dayReport = reports.find((r) => r.dateKey === d.dateKey);
    const dayCalls = dayReport?.metrics?.calls || 0;
    const reportSubmitted = dayReport?.status === 'Submitted';

    return {
      dateKey: d.dateKey,
      weekday: d.shortWeekday,
      prospects: dayProspects,
      leads: dayLeads,
      calls: dayCalls,
      followUps: dayFollowUps,
      followUpsDone: dayFollowUpsDone,
      meetings: dayMeetings,
      siteVisits: daySiteVisits,
      dailyTargetMin,
      dailyTargetAchieved: dayProspects >= dailyTargetMin,
      reportSubmitted,
    };
  });

  const totalProspects = dailyBreakdown.reduce((sum, d) => sum + d.prospects, 0);
  const totalCalls = dailyBreakdown.reduce((sum, d) => sum + (d.calls || 0), 0);
  const daysAchievedCount = dailyBreakdown.filter((d) => d.dailyTargetAchieved).length;
  const daysMissedCount = dailyBreakdown.length - daysAchievedCount;

  const weeklyMinAchieved = totalProspects >= weeklyMin;
  const weeklyStretchAchieved = totalProspects >= weeklyStretch;

  const followUpsCompleted = followUps.filter((f) => f.status === 'Completed').length;
  const meetingsCount = meetings.filter((m) => m.status !== 'Cancelled').length;
  const siteVisitsCount = siteVisits.filter((v) => v.status !== 'Cancelled').length;
  const dealsClosed = deals.length;
  const revenue = deals.reduce((sum, d) => sum + (d.actualRevenueReceived || d.dealValue || 0), 0);
  const reportsSubmitted = dailyBreakdown.filter((d) => d.reportSubmitted).length;

  const prospectScore = clamp((totalProspects / weeklyMin) * 100);
  const followUpScore = followUps.length > 0 ? clamp((followUpsCompleted / followUps.length) * 100) : 100;
  const meetingsVisitsScore = clamp(((meetingsCount + siteVisitsCount) / 8) * 100);
  const weeklyDealGoal = Math.max(1, (settings.monthlyDealTarget || 4) / 4);
  const dealsRevenueScore = clamp((dealsClosed / weeklyDealGoal) * 100);
  const reportingScore = clamp((reportsSubmitted / 6) * 100);

  const w = settings.scoringWeights || {
    prospectGeneration: 30,
    followUpDiscipline: 20,
    meetingsAndVisits: 20,
    dealsAndRevenue: 20,
    reportingDiscipline: 10,
  };
  const weightSum =
    (w.prospectGeneration || 30) +
    (w.followUpDiscipline || 20) +
    (w.meetingsAndVisits || 20) +
    (w.dealsAndRevenue || 20) +
    (w.reportingDiscipline || 10);

  const overallScore = clamp(
    (prospectScore * (w.prospectGeneration || 30) +
      followUpScore * (w.followUpDiscipline || 20) +
      meetingsVisitsScore * (w.meetingsAndVisits || 20) +
      dealsRevenueScore * (w.dealsAndRevenue || 20) +
      reportingScore * (w.reportingDiscipline || 10)) /
      (weightSum || 100)
  );

  const data = {
    owner: ownerId,
    weekKey: window.weekKey,
    weekStartKey: window.weekStartKey,
    weekEndKey: window.weekEndKey,
    reviewMondayKey: window.reviewMondayKey,
    dailyBreakdown,
    totals: {
      prospects: totalProspects,
      calls: totalCalls,
      leadsConverted: leads.length,
      followUpsTotal: followUps.length,
      followUpsCompleted,
      meetings: meetingsCount,
      siteVisits: siteVisitsCount,
      dealsClosed,
      revenue,
      reportsSubmitted,
    },
    targets: {
      weeklyMin,
      weeklyStretch,
      weeklyMinAchieved,
      weeklyStretchAchieved,
      daysAchievedCount,
      daysMissedCount,
    },
    scores: {
      prospectGeneration: prospectScore,
      followUpDiscipline: followUpScore,
      meetingsAndVisits: meetingsVisitsScore,
      dealsAndRevenue: dealsRevenueScore,
      reportingDiscipline: reportingScore,
      overallScore,
    },
    immutableSnapshot: Boolean(finalize),
    status: finalize ? 'Finalized' : 'In Progress',
  };

  return WeeklyPerformance.findOneAndUpdate(
    { owner: ownerId, weekKey: window.weekKey },
    { $set: data },
    { new: true, upsert: true }
  );
}

export async function getDayRecap(ownerId, dateKeyInput) {
  const refDate = dateKeyInput ? new Date(`${dateKeyInput}T12:00:00+05:30`) : new Date();
  const safeDate = Number.isNaN(refDate.getTime()) ? new Date() : refDate;
  const parts = getIstParts(safeDate);
  const dateKey = parts.dateKey;
  const { start, end } = getIstDayBounds(dateKey);

  const settings = await getOrCreateSettings(ownerId);
  const isWorkingDay = settings.workingDays.includes(parts.shortWeekday);

  const [prospects, leads, followUps, meetings, siteVisits, deals, activities, dailyReport] = await Promise.all([
    Prospect.find({ owner: ownerId, createdDateKey: dateKey })
      .select('prospectId name phone propertyType projectName budget budgetMin budgetMax location preferredLocation status temperature createdAt')
      .sort({ createdAt: -1 })
      .lean(),
    Lead.find({ owner: ownerId, convertedDateKey: dateKey })
      .select('leadId prospectId name phone propertyType projectName budget budgetMin budgetMax preferredLocation status leadType convertedAt')
      .sort({ convertedAt: -1 })
      .lean(),
    FollowUp.find({
      owner: ownerId,
      $or: [
        { scheduledDateKey: dateKey },
        { completedAt: { $gte: start, $lte: end } },
      ],
    })
      .select('followUpId clientName clientPhone followUpType scheduledAt scheduledDateKey status outcome notes entityType entityRef entityCode completedAt')
      .sort({ scheduledAt: 1 })
      .lean(),
    Meeting.find({ owner: ownerId, scheduledDateKey: dateKey })
      .select('meetingId title clientName meetingType location scheduledAt status notes entityType entityRef')
      .sort({ scheduledAt: 1 })
      .lean(),
    SiteVisit.find({ owner: ownerId, scheduledDateKey: dateKey })
      .select('visitId projectName clientName location scheduledAt status feedback notes entityType entityRef')
      .sort({ scheduledAt: 1 })
      .lean(),
    Deal.find({ owner: ownerId, closedDateKey: dateKey })
      .select('dealId clientName projectName dealValue actualRevenueReceived status closedAt')
      .sort({ closedAt: -1 })
      .lean(),
    Activity.find({ owner: ownerId, occurredAt: { $gte: start, $lte: end } })
      .sort({ occurredAt: -1 })
      .limit(40)
      .lean(),
    DailyReport.findOne({ owner: ownerId, dateKey }).lean(),
  ]);

  const dailyProspectMin = dailyReport?.prospectTargetMin || settings.dailyProspectTargetMin || 4;
  const dailyProspectMax = dailyReport?.prospectTargetMax || settings.dailyProspectTargetMax || 5;
  const dailyCallsTarget = dailyReport?.callsTarget || 15;
  const callsCount = dailyReport?.metrics?.calls || 0;
  const followUpsCompleted = followUps.filter((f) => f.status === 'Completed').length;
  const wonDeals = deals.filter((d) => d.status === 'Won');
  const revenue = wonDeals.reduce((sum, d) => sum + (d.actualRevenueReceived || d.dealValue || 0), 0);

  return {
    dateKey,
    weekday: parts.weekday,
    shortWeekday: parts.shortWeekday,
    isWorkingDay,
    isMondayReview: parts.shortWeekday === 'Mon',
    targets: {
      dailyProspectMin,
      dailyProspectMax,
      dailyCallsTarget,
    },
    summary: {
      prospectsCount: prospects.length,
      callsCount,
      leadsCount: leads.length,
      followUpsTotal: followUps.length,
      followUpsCompleted,
      meetingsCount: meetings.filter((m) => m.status !== 'Cancelled').length,
      siteVisitsCount: siteVisits.filter((v) => v.status !== 'Cancelled').length,
      dealsCount: wonDeals.length,
      revenue,
      dailyProspectAchieved: prospects.length >= dailyProspectMin,
      dailyCallsAchieved: callsCount >= dailyCallsTarget,
      reportStatus: dailyReport?.status || 'Not Submitted',
      dailyRemarks: dailyReport?.dailyRemarks || '',
      tomorrowsPlan: dailyReport?.tomorrowsPlan || '',
      checklist: dailyReport?.checklist || null,
    },
    prospects,
    leads,
    followUps,
    meetings,
    siteVisits,
    deals,
    activities,
  };
}

export async function getPerformanceAnalytics(ownerId, options = {}) {
  const opts = typeof options === 'string' ? { range: options } : options || {};
  const range = opts.range || 'weekly';
  const cycle = opts.cycle || 'current';
  const weekDate = opts.weekDate || '';

  const now = new Date();
  const todayParts = getIstParts(now);

  let selectedWeek;
  let comparisonWeek;

  if (weekDate && /^\d{4}-\d{2}-\d{2}$/.test(weekDate)) {
    const customRef = new Date(`${weekDate}T12:00:00+05:30`);
    selectedWeek = await computeWeeklyPerformance(ownerId, customRef, { previousCycle: false });
    comparisonWeek = await computeWeeklyPerformance(ownerId, customRef, { previousCycle: true });
  } else if (cycle === 'previous') {
    selectedWeek = await computeWeeklyPerformance(ownerId, now, { previousCycle: true });
    const prevRef = new Date(now.getTime() - 7 * 86400000);
    comparisonWeek = await computeWeeklyPerformance(ownerId, prevRef, { previousCycle: true });
  } else {
    selectedWeek = await computeWeeklyPerformance(ownerId, now, { previousCycle: false });
    comparisonWeek = await computeWeeklyPerformance(ownerId, now, { previousCycle: true });
  }

  const settings = await getOrCreateSettings(ownerId);

  const history = await WeeklyPerformance.find({ owner: ownerId })
    .sort({ weekStartKey: -1 })
    .limit(range === 'monthly' ? 12 : 8)
    .lean();

  const [totalProspects, totalLeads, totalWonDeals, revenueAgg] = await Promise.all([
    Prospect.countDocuments({ owner: ownerId }),
    Lead.countDocuments({ owner: ownerId }),
    Deal.countDocuments({ owner: ownerId, status: 'Won' }),
    Deal.aggregate([
      { $match: { owner: selectedWeek.owner, status: 'Won' } },
      { $group: { _id: null, totalValue: { $sum: '$dealValue' }, totalRevenue: { $sum: '$actualRevenueReceived' } } },
    ]),
  ]);

  const conversionRate = totalProspects > 0 ? Number(((totalLeads / totalProspects) * 100).toFixed(1)) : 0;
  const scoreDelta = selectedWeek.scores.overallScore - (comparisonWeek?.scores?.overallScore || 0);

  return {
    currentWeek: selectedWeek,
    previousWeek: comparisonWeek,
    isMondayReviewDay: todayParts.shortWeekday === 'Mon',
    todayDateKey: todayParts.dateKey,
    scoreDelta,
    weights: settings.scoringWeights,
    history: history.reverse(),
    overall: {
      totalProspects,
      totalLeads,
      totalWonDeals,
      conversionRate,
      totalDealValue: revenueAgg[0]?.totalValue || 0,
      totalRevenue: revenueAgg[0]?.totalRevenue || 0,
    },
  };
}

export async function syncWeeklyReportsOnLogin(ownerId) {
  const now = new Date();
  const todayParts = getIstParts(now);

  // On Monday (Review Day), finalize the just-completed Tue-Sun operating week (e.g. 15 Dec - 20 Dec on Mon 21 Dec).
  // On Tue-Sun, ensure the previous Tue-Sun week is finalized & stored, and keep the current active Tue-Sun week updated.
  if (todayParts.shortWeekday === 'Mon') {
    const finalizedWeek = await computeWeeklyPerformance(ownerId, now, { previousCycle: false, finalize: true });
    await computeWeeklyPerformance(ownerId, now, { previousCycle: true, finalize: true });
    return { finalizedWeek };
  }

  const previousFinalized = await computeWeeklyPerformance(ownerId, now, { previousCycle: true, finalize: true });
  const activeWeek = await computeWeeklyPerformance(ownerId, now, { previousCycle: false, finalize: false });
  return { previousFinalized, activeWeek };
}

export async function getWeeklyReportDetail(ownerId, weekKey) {
  const settings = await getOrCreateSettings(ownerId);
  let report = await WeeklyPerformance.findOne({ owner: ownerId, weekKey }).lean();

  if (!report) {
    const match = String(weekKey || '').match(/^(\d{4}-\d{2}-\d{2})_to_(\d{4}-\d{2}-\d{2})$/);
    if (!match) {
      const err = new Error('Invalid weekly report key format.');
      err.statusCode = 400;
      throw err;
    }
    const startRef = new Date(`${match[1]}T12:00:00+05:30`);
    const todayKey = getIstParts(new Date()).dateKey;
    const isPastWeek = match[2] < todayKey;
    const computed = await computeWeeklyPerformance(ownerId, startRef, {
      previousCycle: false,
      finalize: isPastWeek,
    });
    report = typeof computed.toObject === 'function' ? computed.toObject() : computed;
  }

  const defaultDayKey = report.dailyBreakdown?.[0]?.dateKey || report.weekStartKey;
  const initialDayRecap = defaultDayKey ? await getDayRecap(ownerId, defaultDayKey) : null;

  return {
    report,
    weights: settings.scoringWeights,
    initialDayRecap,
  };
}
