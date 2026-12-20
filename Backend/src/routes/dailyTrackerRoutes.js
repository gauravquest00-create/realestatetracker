import { Router } from 'express';
import * as ctrl from '../controllers/dailyTrackerController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();
router.use(requireAuth);
router.get('/', ctrl.getByDate);
router.post('/submit', ctrl.submit);
router.get('/history', ctrl.history);
export default router;
