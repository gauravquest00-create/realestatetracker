import User from '../models/User.js';
import FollowUp from '../models/FollowUp.js';
import { getDailyReport } from '../services/dailyTrackerService.js';
import { getOrCreateSettings } from '../services/settingsService.js';
import { dispatchNotification } from '../integrations/notifications/notificationDispatcher.js';
import { getIstParts } from '../utils/dateTime.js';
import { logger } from '../utils/logger.js';

export async function runDailyEveningJob() {
  const now = new Date();
  const { dateKey } = getIstParts(now);
  const users = await User.find({ status: 'active' }).lean();
  logger.info('Running dailyEveningJob', { dateKey, userCount: users.length });

  for (const user of users) {
    try {
      const settings = await getOrCreateSettings(user._id);
      if (!settings.automation?.enableCronJobs) continue;

      await FollowUp.updateMany(
        { owner: user._id, status: { $in: ['Pending', 'Scheduled', 'Confirmed'] }, scheduledAt: { $lt: now } },
        { $set: { status: 'Overdue' } }
      );

      const report = await getDailyReport(user._id, dateKey);
      const overdueCount = await FollowUp.countDocuments({ owner: user._id, status: 'Overdue' });

      if (report.isWorkingDay && !report.dailyTargetAchieved) {
        await dispatchNotification(user._id, {
          title: 'Daily Prospect Target Check',
          message: `You have logged ${report.metrics.newProspects}/${report.prospectTargetMin} prospects today. ${overdueCount} overdue follow-ups need attention.`,
          category: 'target',
          severity: 'warning',
          link: '/daily-tracker',
          dedupeKey: `evening_target_${dateKey}`,
        });
      }

      if (report.status !== 'Submitted') {
        await dispatchNotification(user._id, {
          title: 'Submit Today’s Daily Report',
          message: 'Your Daily Tracker report is still in Draft. Submit before wrapping up to keep your reporting score at 100%.',
          category: 'target',
          severity: 'info',
          link: '/daily-tracker',
          dedupeKey: `evening_report_${dateKey}`,
        });
      }
    } catch (err) {
      logger.error('dailyEveningJob failed for user', { userId: user._id, error: err.message });
    }
  }
}
