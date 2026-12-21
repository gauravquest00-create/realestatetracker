import User from '../models/User.js';
import { publishWeeklyReport } from '../services/performanceService.js';
import { getOrCreateSettings } from '../services/settingsService.js';
import { getIstParts } from '../utils/dateTime.js';
import { logger } from '../utils/logger.js';

export async function runMondayWeeklyAuditJob() {
  const { dateKey } = getIstParts(new Date());
  const users = await User.find({ status: 'active' }).lean();
  logger.info('Running Monday 11 PM auto-publish weekly report job', { dateKey });

  for (const user of users) {
    try {
      const settings = await getOrCreateSettings(user._id);
      if (!settings.automation?.enableCronJobs) continue;

      const { report, alreadyPublished } = await publishWeeklyReport(user._id, {
        publishMode: 'auto',
      });

      if (alreadyPublished) {
        logger.info('Weekly report already published manually — skipping auto-publish', {
          userId: user._id,
          weekKey: report.weekKey,
        });
      }
    } catch (err) {
      logger.error('mondayWeeklyAuditJob failed', { userId: user._id, error: err.message });
    }
  }
}
