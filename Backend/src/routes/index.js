import { Router } from 'express';
import authRoutes from './authRoutes.js';
import dashboardRoutes from './dashboardRoutes.js';
import prospectRoutes from './prospectRoutes.js';
import leadRoutes from './leadRoutes.js';
import followUpRoutes from './followUpRoutes.js';
import meetingRoutes from './meetingRoutes.js';
import siteVisitRoutes from './siteVisitRoutes.js';
import dealRoutes from './dealRoutes.js';
import dailyTrackerRoutes from './dailyTrackerRoutes.js';
import performanceRoutes from './performanceRoutes.js';
import activityRoutes from './activityRoutes.js';
import projectRoutes from './projectRoutes.js';
import settingsRoutes from './settingsRoutes.js';
import notificationRoutes from './notificationRoutes.js';
import importExportRoutes from './importExportRoutes.js';
import uploadRoutes from './uploadRoutes.js';
import callingRoutes from './callingRoutes.js';

const router = Router();

router.get('/health', (req, res) => {
  res.json({ success: true, service: 'Real Estate Tracker API', timezone: 'Asia/Kolkata', timestamp: new Date().toISOString() });
});

router.use('/auth', authRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/prospects', prospectRoutes);
router.use('/leads', leadRoutes);
router.use('/follow-ups', followUpRoutes);
router.use('/meetings', meetingRoutes);
router.use('/site-visits', siteVisitRoutes);
router.use('/deals', dealRoutes);
router.use('/daily-tracker', dailyTrackerRoutes);
router.use('/performance', performanceRoutes);
router.use('/activities', activityRoutes);
router.use('/projects', projectRoutes);
router.use('/settings', settingsRoutes);
router.use('/notifications', notificationRoutes);
router.use('/data', importExportRoutes);
router.use('/uploads', uploadRoutes);
router.use('/calling', callingRoutes);

export default router;
