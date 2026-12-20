import Prospect from '../models/Prospect.js';
import Lead from '../models/Lead.js';
import FollowUp from '../models/FollowUp.js';
import Meeting from '../models/Meeting.js';
import SiteVisit from '../models/SiteVisit.js';
import Deal from '../models/Deal.js';
import Activity from '../models/Activity.js';
import { getIstParts } from '../utils/dateTime.js';
import { getOrCreateSettings } from './settingsService.js';
import { computeWeeklyPerformance } from './performanceService.js';

export async function getDashboardSummary(ownerId) {
  const now = new Date();
  const todayParts = getIstParts(now);
  const monthStart = new Date(`${todayParts.year}-${String(todayParts.month).padStart(2, '0')}-01T00:00:00.000+05:30`);

  const [
    settings,
    weeklyPerf,
    prevWeeklyPerf,
    todayProspects,
    totalProspects,
    activeLeads,
    totalLeads,
    totalMeetings,
    totalSiteVisits,
    totalWonDeals,
    monthWonDeals,
    upcomingFollowUps,
    overdueFollowUpsCount,
    upcomingMeetings,
    upcomingVisits,
    recentActivities,
  ] = await Promise.all([
    getOrCreateSettings(ownerId),
    computeWeeklyPerformance(ownerId, now, { previousCycle: false }),
    computeWeeklyPerformance(ownerId, now, { previousCycle: true }),
    Prospect.countDocuments({ owner: ownerId, createdDateKey: todayParts.dateKey }),
    Prospect.countDocuments({ owner: ownerId }),
    Lead.countDocuments({ owner: ownerId, status: { $nin: ['Won', 'Lost'] } }),
    Lead.countDocuments({ owner: ownerId }),
    Meeting.countDocuments({ owner: ownerId, status: { $ne: 'Cancelled' } }),
    SiteVisit.countDocuments({ owner: ownerId, status: { $ne: 'Cancelled' } }),
    Deal.countDocuments({ owner: ownerId, status: 'Won' }),
    Deal.find({ owner: ownerId, status: 'Won', closedAt: { $gte: monthStart } }).lean(),
    FollowUp.find({ owner: ownerId, status: { $in: ['Pending', 'Confirmed', 'Scheduled'] }, scheduledAt: { $gte: now } })
      .sort({ scheduledAt: 1 })
      .limit(5)
      .lean(),
    FollowUp.countDocuments({ owner: ownerId, status: 'Overdue' }),
    Meeting.find({ owner: ownerId, status: { $in: ['Scheduled', 'Confirmed'] }, scheduledAt: { $gte: now } })
      .sort({ scheduledAt: 1 })
      .limit(5)
      .lean(),
    SiteVisit.find({ owner: ownerId, status: { $in: ['Planned', 'Pending', 'Confirmed'] }, scheduledAt: { $gte: now } })
      .sort({ scheduledAt: 1 })
      .limit(5)
      .lean(),
    Activity.find({ owner: ownerId }).sort({ occurredAt: -1 }).limit(8).lean(),
  ]);

  const monthDealValue = monthWonDeals.reduce((sum, d) => sum + (d.dealValue || 0), 0);
  const monthRevenue = monthWonDeals.reduce((sum, d) => sum + (d.actualRevenueReceived || 0), 0);
  const conversionRate = totalProspects > 0 ? Number(((totalLeads / totalProspects) * 100).toFixed(1)) : 0;

  // Merge upcoming schedule items sorted chronologically
  const upcomingSchedule = [
    ...upcomingFollowUps.map((f) => ({
      id: String(f._id),
      type: 'Follow-up',
      title: `Follow-up ${f.followUpType}`,
      subtitle: `${f.clientName}${f.notes ? ` — ${f.notes}` : ''}`,
      scheduledAt: f.scheduledAt,
      status: f.status,
      link: '/follow-ups',
    })),
    ...upcomingMeetings.map((m) => ({
      id: String(m._id),
      type: 'Meeting',
      title: m.title,
      subtitle: `${m.clientName || 'Internal'}${m.location ? ` • ${m.location}` : ''}`,
      scheduledAt: m.scheduledAt,
      status: m.status,
      link: '/meetings',
    })),
    ...upcomingVisits.map((v) => ({
      id: String(v._id),
      type: 'Site Visit',
      title: `Site Visit — ${v.projectName}`,
      subtitle: `${v.clientName}${v.location ? ` • ${v.location}` : ''}`,
      scheduledAt: v.scheduledAt,
      status: v.status,
      link: '/site-visits',
    })),
  ]
    .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt))
    .slice(0, 6);

  const scoreDelta = weeklyPerf.scores.overallScore - (prevWeeklyPerf?.scores?.overallScore || 0);
  const weeklyProspectDelta =
    prevWeeklyPerf?.totals?.prospects > 0
      ? Math.round(((weeklyPerf.totals.prospects - prevWeeklyPerf.totals.prospects) / prevWeeklyPerf.totals.prospects) * 100)
      : 0;

  return {
    today: {
      dateKey: todayParts.dateKey,
      weekday: todayParts.weekday,
      isReviewDay: todayParts.shortWeekday === settings.weeklyReviewDay,
      prospectTargetMin: settings.dailyProspectTargetMin,
      prospectTargetMax: settings.dailyProspectTargetMax,
      prospectsCount: todayProspects,
      onTrack: todayProspects >= settings.dailyProspectTargetMin,
    },
    weekly: {
      weekStartKey: weeklyPerf.weekStartKey,
      weekEndKey: weeklyPerf.weekEndKey,
      prospectsCount: weeklyPerf.totals.prospects,
      minTarget: weeklyPerf.targets.weeklyMin,
      stretchTarget: weeklyPerf.targets.weeklyStretch,
      minAchieved: weeklyPerf.targets.weeklyMinAchieved,
      stretchAchieved: weeklyPerf.targets.weeklyStretchAchieved,
      prospectDeltaPercent: weeklyProspectDelta,
      dailyTrend: weeklyPerf.dailyBreakdown,
    },
    kpis: {
      activeLeads,
      overdueFollowUps: overdueFollowUpsCount,
      todayFollowUps: upcomingFollowUps.filter((f) => f.scheduledDateKey === todayParts.dateKey).length,
      upcomingMeetings: upcomingMeetings.length,
      upcomingSiteVisits: upcomingVisits.length,
      dealsThisMonth: monthWonDeals.length,
      monthDealValue,
      monthRevenue,
    },
    performance: {
      overallScore: weeklyPerf.scores.overallScore,
      scoreDelta,
      breakdown: weeklyPerf.scores,
    },
    pipeline: {
      prospects: totalProspects,
      leads: totalLeads,
      meetings: totalMeetings,
      siteVisits: totalSiteVisits,
      deals: totalWonDeals,
      conversionRate,
      monthRevenue,
    },
    upcomingSchedule,
    recentActivities,
  };
}
