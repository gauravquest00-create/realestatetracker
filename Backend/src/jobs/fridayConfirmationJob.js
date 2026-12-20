import User from '../models/User.js';
import SiteVisit from '../models/SiteVisit.js';
import Meeting from '../models/Meeting.js';
import { getOrCreateSettings } from '../services/settingsService.js';
import { dispatchNotification } from '../integrations/notifications/notificationDispatcher.js';
import { getIstParts } from '../utils/dateTime.js';
import { logger } from '../utils/logger.js';

export async function runFridayConfirmationJob() {
  const now = new Date();
  const { dateKey } = getIstParts(now);
  const in72h = new Date(now.getTime() + 72 * 3600 * 1000);
  const users = await User.find({ status: 'active' }).lean();
  logger.info('Running fridayConfirmationJob', { dateKey });

  for (const user of users) {
    try {
      const settings = await getOrCreateSettings(user._id);
      if (!settings.automation?.enableCronJobs) continue;

      const [unconfirmedVisits, unconfirmedMeetings] = await Promise.all([
        SiteVisit.countDocuments({
          owner: user._id,
          scheduledAt: { $gte: now, $lte: in72h },
          status: { $in: ['Planned', 'Pending'] },
        }),
        Meeting.countDocuments({
          owner: user._id,
          scheduledAt: { $gte: now, $lte: in72h },
          status: 'Scheduled',
        }),
      ]);

      await dispatchNotification(user._id, {
        title: 'Friday Weekend Visit Confirmation',
        message: `${unconfirmedVisits} weekend site visits and ${unconfirmedMeetings} meetings need client confirmation before Saturday.`,
        category: 'site-visit',
        severity: unconfirmedVisits > 0 ? 'warning' : 'success',
        link: '/site-visits',
        dedupeKey: `friday_confirm_${dateKey}`,
      });
    } catch (err) {
      logger.error('fridayConfirmationJob failed', { userId: user._id, error: err.message });
    }
  }
}
