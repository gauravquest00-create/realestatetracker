import { Router } from 'express';
import * as ctrl from '../controllers/performanceController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();
router.use(requireAuth);
router.get('/', ctrl.analytics);
router.get('/day', ctrl.dayRecap);
router.get('/week/:weekKey', ctrl.weekDetail);
router.post('/publish', ctrl.publishWeek);
router.post('/week/:weekKey/publish', ctrl.publishWeek);
router.post('/audit-now', ctrl.triggerWeeklyAudit);
export default router;
