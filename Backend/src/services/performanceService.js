import Prospect from '../models/Prospect.js';
import Lead from '../models/Lead.js';
import FollowUp from '../models/FollowUp.js';
import Meeting from '../models/Meeting.js';
import SiteVisit from '../models/SiteVisit.js';
import Deal from '../models/Deal.js';
import DailyReport from '../models/DailyReport.js';
import WeeklyPerformance from '../models/WeeklyPerformance.js';
import { getOperatingWeekWindow } from '../utils/dateTime.js';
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

export async function getPerformanceAnalytics(ownerId, range = 'weekly') {
  const currentWeek = await computeWeeklyPerformance(ownerId, new Date(), { previousCycle: false });
  const previousWeek = await computeWeeklyPerformance(ownerId, new Date(), { previousCycle: true });
  const settings = await getOrCreateSettings(ownerId);

  const history = await WeeklyPerformance.find({ owner: ownerId })
    .sort({ weekStartKey: -1 })
    .limit(range === 'monthly' ? 12 : 6)
    .lean();

  const [totalProspects, totalLeads, totalWonDeals, revenueAgg] = await Promise.all([
    Prospect.countDocuments({ owner: ownerId }),
    Lead.countDocuments({ owner: ownerId }),
    Deal.countDocuments({ owner: ownerId, status: 'Won' }),
    Deal.aggregate([
      { $match: { owner: currentWeek.owner, status: 'Won' } },
      { $group: { _id: null, totalValue: { $sum: '$dealValue' }, totalRevenue: { $sum: '$actualRevenueReceived' } } },
    ]),
  ]);

  const conversionRate = totalProspects > 0 ? Number(((totalLeads / totalProspects) * 100).toFixed(1)) : 0;
  const scoreDelta = currentWeek.scores.overallScore - (previousWeek?.scores?.overallScore || 0);

  return {
    currentWeek,
    previousWeek,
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
