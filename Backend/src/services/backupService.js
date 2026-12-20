import Prospect from '../models/Prospect.js';
import Lead from '../models/Lead.js';
import FollowUp from '../models/FollowUp.js';
import Meeting from '../models/Meeting.js';
import SiteVisit from '../models/SiteVisit.js';
import Deal from '../models/Deal.js';
import Activity from '../models/Activity.js';
import DailyReport from '../models/DailyReport.js';
import WeeklyPerformance from '../models/WeeklyPerformance.js';
import Project from '../models/Project.js';
import Setting from '../models/Setting.js';
import { recordAudit } from '../helpers/historyHelper.js';

export async function createFullBackup(ownerId) {
  const [prospects, leads, followUps, meetings, siteVisits, deals, activities, dailyReports, weeklyPerformance, projects, settings] =
    await Promise.all([
      Prospect.find({ owner: ownerId }).lean(),
      Lead.find({ owner: ownerId }).lean(),
      FollowUp.find({ owner: ownerId }).lean(),
      Meeting.find({ owner: ownerId }).lean(),
      SiteVisit.find({ owner: ownerId }).lean(),
      Deal.find({ owner: ownerId }).lean(),
      Activity.find({ owner: ownerId }).lean(),
      DailyReport.find({ owner: ownerId }).lean(),
      WeeklyPerformance.find({ owner: ownerId }).lean(),
      Project.find({ owner: ownerId }).lean(),
      Setting.findOne({ owner: ownerId }).lean(),
    ]);

  await recordAudit({
    owner: ownerId,
    entityType: 'System',
    entityId: 'BACKUP',
    action: 'EXPORT_FULL_BACKUP',
    after: { prospects: prospects.length, leads: leads.length, deals: deals.length },
  });

  return {
    version: '1.0.0',
    exportedAt: new Date().toISOString(),
    timezone: 'Asia/Kolkata',
    collections: {
      projects,
      prospects,
      leads,
      followUps,
      meetings,
      siteVisits,
      deals,
      activities,
      dailyReports,
      weeklyPerformance,
      settings,
    },
  };
}

export async function validateAndRestoreBackup(ownerId, backupPayload, { dryRun = true } = {}) {
  if (!backupPayload || typeof backupPayload !== 'object' || !backupPayload.collections) {
    const err = new Error('Invalid backup structure. Expected a Real Estate Tracker backup JSON with a collections object.');
    err.statusCode = 400;
    throw err;
  }

  const c = backupPayload.collections;
  const counts = {
    projects: Array.isArray(c.projects) ? c.projects.length : 0,
    prospects: Array.isArray(c.prospects) ? c.prospects.length : 0,
    leads: Array.isArray(c.leads) ? c.leads.length : 0,
    followUps: Array.isArray(c.followUps) ? c.followUps.length : 0,
    meetings: Array.isArray(c.meetings) ? c.meetings.length : 0,
    siteVisits: Array.isArray(c.siteVisits) ? c.siteVisits.length : 0,
    deals: Array.isArray(c.deals) ? c.deals.length : 0,
    activities: Array.isArray(c.activities) ? c.activities.length : 0,
    dailyReports: Array.isArray(c.dailyReports) ? c.dailyReports.length : 0,
    weeklyPerformance: Array.isArray(c.weeklyPerformance) ? c.weeklyPerformance.length : 0,
  };

  if (dryRun) {
    return { valid: true, dryRun: true, counts };
  }

  // Safe non-destructive upsert restore by unique business key (never wipes history silently)
  let restored = 0;
  for (const p of c.projects || []) {
    if (!p.projectCode) continue;
    await Project.updateOne({ owner: ownerId, projectCode: p.projectCode }, { $setOnInsert: { ...p, owner: ownerId } }, { upsert: true });
    restored += 1;
  }
  for (const pr of c.prospects || []) {
    if (!pr.prospectId) continue;
    await Prospect.updateOne({ owner: ownerId, prospectId: pr.prospectId }, { $setOnInsert: { ...pr, owner: ownerId } }, { upsert: true });
    restored += 1;
  }
  for (const l of c.leads || []) {
    if (!l.leadId) continue;
    await Lead.updateOne({ owner: ownerId, leadId: l.leadId }, { $setOnInsert: { ...l, owner: ownerId } }, { upsert: true });
    restored += 1;
  }

  await recordAudit({
    owner: ownerId,
    entityType: 'System',
    entityId: 'RESTORE',
    action: 'RESTORE_BACKUP',
    source: 'restore',
    after: { counts, restored },
  });

  return { valid: true, dryRun: false, counts, restored };
}
