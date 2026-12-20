import Prospect from '../models/Prospect.js';
import Lead from '../models/Lead.js';
import FollowUp from '../models/FollowUp.js';
import Meeting from '../models/Meeting.js';
import SiteVisit from '../models/SiteVisit.js';
import Deal from '../models/Deal.js';
import DailyReport from '../models/DailyReport.js';
import WeeklyPerformance from '../models/WeeklyPerformance.js';
import Activity from '../models/Activity.js';
import { buildExportBuffer } from './generators/exportGenerator.js';
import { formatIstShort } from '../utils/dateTime.js';

export async function generateModuleExport(ownerId, { moduleName = 'prospects', format = 'xlsx', status, startDate, endDate, ids, fields }) {
  const filter = { owner: ownerId };
  if (status && status !== 'All') filter.status = status;
  if (ids && Array.isArray(ids) && ids.length > 0) filter._id = { $in: ids };
  if (startDate || endDate) {
    filter.createdAt = {};
    if (startDate) filter.createdAt.$gte = new Date(startDate);
    if (endDate) filter.createdAt.$lte = new Date(endDate);
  }

  let rows = [];
  if (moduleName === 'prospects') {
    const docs = await Prospect.find(filter).sort({ createdAt: -1 }).lean();
    rows = docs.map((d) => ({
      ProspectID: d.prospectId,
      Name: d.name,
      Phone: d.phone,
      Email: d.email,
      Source: d.source,
      Location: d.location,
      PreferredLocation: d.preferredLocation,
      Requirement: d.propertyType,
      Size: d.sizeRequirement,
      Budget: d.budget,
      Temperature: d.temperature,
      Status: d.status,
      ConvertedLeadID: d.convertedLeadId || '',
      CreatedAt: formatIstShort(d.createdAt),
    }));
  } else if (moduleName === 'leads') {
    const docs = await Lead.find(filter).sort({ convertedAt: -1 }).lean();
    rows = docs.map((d) => ({
      LeadID: d.leadId,
      ProspectID: d.prospectId,
      Name: d.name,
      Phone: d.phone,
      Email: d.email,
      LeadType: d.leadType,
      Status: d.status,
      Budget: d.budget,
      PreferredLocation: d.preferredLocation,
      QualificationReason: d.qualificationReason,
      ConvertedAt: formatIstShort(d.convertedAt),
    }));
  } else if (moduleName === 'deals') {
    const docs = await Deal.find(filter).sort({ createdAt: -1 }).lean();
    rows = docs.map((d) => ({
      DealID: d.dealId,
      LeadID: d.leadId,
      Client: d.clientName,
      Project: d.projectName,
      DealValue: d.dealValue,
      RevenueReceived: d.actualRevenueReceived,
      PaymentStatus: d.paymentStatus,
      Status: d.status,
      CreatedAt: formatIstShort(d.createdAt),
    }));
  } else if (moduleName === 'follow-ups') {
    const docs = await FollowUp.find(filter).sort({ scheduledAt: -1 }).lean();
    rows = docs.map((d) => ({
      FollowUpID: d.followUpId,
      Client: d.clientName,
      EntityCode: d.entityCode,
      Type: d.followUpType,
      ScheduledAt: formatIstShort(d.scheduledAt),
      Status: d.status,
      Outcome: d.outcome,
      Notes: d.notes,
    }));
  } else if (moduleName === 'meetings') {
    const docs = await Meeting.find(filter).sort({ scheduledAt: -1 }).lean();
    rows = docs.map((d) => ({
      MeetingID: d.meetingId,
      Title: d.title,
      Client: d.clientName,
      Project: d.projectName,
      Location: d.location,
      ScheduledAt: formatIstShort(d.scheduledAt),
      Status: d.status,
      Outcome: d.outcome,
    }));
  } else if (moduleName === 'site-visits') {
    const docs = await SiteVisit.find(filter).sort({ scheduledAt: -1 }).lean();
    rows = docs.map((d) => ({
      VisitID: d.visitId,
      Client: d.clientName,
      Project: d.projectName,
      ScheduledAt: formatIstShort(d.scheduledAt),
      Weekend: d.isWeekendVisit ? 'Yes' : 'No',
      Status: d.status,
      Feedback: d.feedback,
      NextAction: d.nextAction,
    }));
  } else if (moduleName === 'daily-reports') {
    const docs = await DailyReport.find(filter).sort({ dateKey: -1 }).lean();
    rows = docs.map((d) => ({
      Date: d.dateKey,
      Weekday: d.weekday,
      Prospects: d.metrics?.newProspects || 0,
      Calls: d.metrics?.calls || 0,
      Leads: d.metrics?.leadConversions || 0,
      FollowUps: d.metrics?.followUpsCompleted || 0,
      Meetings: d.metrics?.meetingsCompleted || 0,
      SiteVisits: d.metrics?.siteVisitsCompleted || 0,
      Deals: d.metrics?.dealsClosed || 0,
      TargetAchieved: d.dailyTargetAchieved ? 'Yes' : 'No',
      Status: d.status,
      Remarks: d.dailyRemarks,
    }));
  } else if (moduleName === 'weekly-performance') {
    const docs = await WeeklyPerformance.find(filter).sort({ weekStartKey: -1 }).lean();
    rows = docs.map((d) => ({
      Week: `${d.weekStartKey} to ${d.weekEndKey}`,
      Prospects: d.totals?.prospects || 0,
      WeeklyMinTarget: d.targets?.weeklyMin || 24,
      WeeklyMinAchieved: d.targets?.weeklyMinAchieved ? 'Yes' : 'No',
      LeadsConverted: d.totals?.leadsConverted || 0,
      DealsClosed: d.totals?.dealsClosed || 0,
      Revenue: d.totals?.revenue || 0,
      OverallScore: d.scores?.overallScore || 0,
      Status: d.status,
    }));
  } else if (moduleName === 'activities') {
    const docs = await Activity.find(filter).sort({ occurredAt: -1 }).limit(1000).lean();
    rows = docs.map((d) => ({
      EntityID: d.entityId,
      EntityType: d.entityType,
      EventType: d.eventType,
      Title: d.title,
      Description: d.description,
      TimestampIST: d.formattedTimestamp,
      Source: d.actionSource,
    }));
  }

  // Optional field selection filter
  if (Array.isArray(fields) && fields.length > 0) {
    rows = rows.map((row) => {
      const filtered = {};
      for (const f of fields) {
        if (row[f] !== undefined) filtered[f] = row[f];
      }
      return filtered;
    });
  }

  return buildExportBuffer(rows, format, moduleName);
}
