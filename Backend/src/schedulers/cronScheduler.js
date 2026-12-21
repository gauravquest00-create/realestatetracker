import cron from 'node-cron';
import { env } from '../config/environment.js';
import { logger } from '../utils/logger.js';
import { runDailyMorningJob } from '../jobs/dailyMorningJob.js';
import { runDailyEveningJob } from '../jobs/dailyEveningJob.js';
import { runFridayConfirmationJob } from '../jobs/fridayConfirmationJob.js';
import { runSundaySummaryJob } from '../jobs/sundaySummaryJob.js';
import { runMondayWeeklyAuditJob } from '../jobs/mondayWeeklyAuditJob.js';

const scheduledTasks = [];

export function startCronScheduler() {
  if (!env.enableCronJobs) {
    logger.info('Cron scheduler disabled via ENABLE_CRON_JOBS=false');
    return;
  }

  const opts = { timezone: 'Asia/Kolkata' };

  // Daily Morning Briefing at 08:30 AM IST
  scheduledTasks.push(cron.schedule('30 8 * * *', runDailyMorningJob, opts));

  // Daily Evening Target & Overdue Check at 07:30 PM IST
  scheduledTasks.push(cron.schedule('30 19 * * *', runDailyEveningJob, opts));

  // Friday Weekend Site Visit Confirmation at 11:00 AM IST
  scheduledTasks.push(cron.schedule('0 11 * * 5', runFridayConfirmationJob, opts));

  // Sunday Weekly Aggregation at 09:00 PM IST
  scheduledTasks.push(cron.schedule('0 21 * * 0', runSundaySummaryJob, opts));

  // Monday Weekly Report Auto-Publish at 11:00 PM IST (only if not manually published)
  scheduledTasks.push(cron.schedule('0 23 * * 1', runMondayWeeklyAuditJob, opts));

  logger.info(`Cron scheduler started with ${scheduledTasks.length} jobs in Asia/Kolkata timezone`);
}

export function stopCronScheduler() {
  for (const task of scheduledTasks) task.stop();
}
