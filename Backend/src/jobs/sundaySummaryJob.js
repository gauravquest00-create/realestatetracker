import User from '../models/User.js';
import { computeWeeklyPerformance } from '../services/performanceService.js';
import { getOrCreateSettings } from '../services/settingsService.js';
import { dispatchNotification } from '../integrations/notifications/notificationDispatcher.js';
import { getIstParts } from '../utils/dateTime.js';
import { logger } from '../utils/logger.js';

export async function runSundaySummaryJob() {
  const { dateKey } = getIstParts(new Date());
  const users = await User.find({ status: 'active' }).lean();
  logger.info('Running sundaySummaryJob', { dateKey });

  for (const user of users) {
    try {
      const settings = await getOrCreateSettings(user._id);
      if (!settings.automation?.enableCronJobs) continue;

      const perf = await computeWeeklyPerformance(user._id, new Date(), { previousCycle: false, finalize: false });
      await dispatchNotification(user._id, {
        title: 'Sunday Weekly Wrap-up Ready',
        message: `Week total: ${perf.totals.prospects}/${perf.targets.weeklyMin} prospects, ${perf.totals.leadsConverted} leads, ${perf.totals.dealsClosed} deals. Overall score: ${perf.scores.overallScore}%.`,
        category: 'weekly-review',
        severity: perf.targets.weeklyMinAchieved ? 'success' : 'warning',
        link: '/performance',
        dedupeKey: `sunday_summary_${dateKey}`,
      });
    } catch (err) {
      logger.error('sundaySummaryJob failed', { userId: user._id, error: err.message });
    }
  }
}
