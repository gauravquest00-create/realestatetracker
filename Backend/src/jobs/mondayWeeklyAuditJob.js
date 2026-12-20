import User from '../models/User.js';
import { computeWeeklyPerformance } from '../services/performanceService.js';
import { getOrCreateSettings } from '../services/settingsService.js';
import { dispatchNotification } from '../integrations/notifications/notificationDispatcher.js';
import { recordActivity } from '../helpers/historyHelper.js';
import { getIstParts } from '../utils/dateTime.js';
import { logger } from '../utils/logger.js';

export async function runMondayWeeklyAuditJob() {
  const { dateKey } = getIstParts(new Date());
  const users = await User.find({ status: 'active' }).lean();
  logger.info('Running mondayWeeklyAuditJob', { dateKey });

  for (const user of users) {
    try {
      const settings = await getOrCreateSettings(user._id);
      if (!settings.automation?.enableCronJobs) continue;

      const snapshot = await computeWeeklyPerformance(user._id, new Date(), { previousCycle: false, finalize: true });

      await recordActivity({
        owner: user._id,
        entityId: snapshot.weekKey,
        entityRef: snapshot._id,
        entityType: 'System',
        eventType: 'WEEKLY_SNAPSHOT_FINALIZED',
        title: `Monday Weekly Audit Finalized (${snapshot.weekStartKey} – ${snapshot.weekEndKey})`,
        description: `Prospects: ${snapshot.totals.prospects}/${snapshot.targets.weeklyMin} (${snapshot.targets.weeklyMinAchieved ? 'Achieved' : 'Missed'}). Overall Score: ${snapshot.scores.overallScore}%.`,
        actionSource: 'cron',
      });

      await dispatchNotification(user._id, {
        title: 'Monday Weekly Review Finalized',
        message: `Immutable snapshot saved for ${snapshot.weekStartKey}–${snapshot.weekEndKey}. Weekly target: ${snapshot.targets.weeklyMinAchieved ? 'Achieved' : 'Missed'} (${snapshot.totals.prospects} prospects, ${snapshot.scores.overallScore}% score).`,
        category: 'weekly-review',
        severity: snapshot.targets.weeklyMinAchieved ? 'success' : 'warning',
        link: '/performance',
        dedupeKey: `monday_audit_${dateKey}`,
      });
    } catch (err) {
      logger.error('mondayWeeklyAuditJob failed', { userId: user._id, error: err.message });
    }
  }
}
