import User from '../models/User.js';
import FollowUp from '../models/FollowUp.js';
import Meeting from '../models/Meeting.js';
import SiteVisit from '../models/SiteVisit.js';
import { getDailyReport } from '../services/dailyTrackerService.js';
import { getOrCreateSettings } from '../services/settingsService.js';
import { dispatchNotification } from '../integrations/notifications/notificationDispatcher.js';
import { getIstParts } from '../utils/dateTime.js';
import { logger } from '../utils/logger.js';

export async function runDailyMorningJob() {
  const { dateKey, weekday } = getIstParts(new Date());
  const users = await User.find({ status: 'active' }).lean();
  logger.info('Running dailyMorningJob', { dateKey, weekday, userCount: users.length });

  for (const user of users) {
    try {
      const settings = await getOrCreateSettings(user._id);
      if (!settings.automation?.enableCronJobs) continue;

      await getDailyReport(user._id, dateKey);

      const [dueFollowUps, todayMeetings, todayVisits] = await Promise.all([
        FollowUp.countDocuments({ owner: user._id, scheduledDateKey: dateKey, status: { $in: ['Pending', 'Confirmed', 'Scheduled'] } }),
        Meeting.countDocuments({ owner: user._id, scheduledDateKey: dateKey, status: { $in: ['Scheduled', 'Confirmed'] } }),
        SiteVisit.countDocuments({ owner: user._id, scheduledDateKey: dateKey, status: { $in: ['Planned', 'Pending', 'Confirmed'] } }),
      ]);

      await dispatchNotification(user._id, {
        title: `Morning Briefing — ${weekday}`,
        message: `Today: ${dueFollowUps} follow-ups, ${todayMeetings} meetings, ${todayVisits} site visits. Target: ${settings.dailyProspectTargetMin}–${settings.dailyProspectTargetMax} prospects.`,
        category: 'target',
        severity: 'info',
        link: '/dashboard',
        dedupeKey: `morning_${dateKey}`,
      });
    } catch (err) {
      logger.error('dailyMorningJob failed for user', { userId: user._id, error: err.message });
    }
  }
}
