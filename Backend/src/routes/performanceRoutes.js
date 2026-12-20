import { Router } from 'express';
import * as ctrl from '../controllers/performanceController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();
router.use(requireAuth);
router.get('/', ctrl.analytics);
router.post('/audit-now', ctrl.triggerWeeklyAudit);
export default router;
