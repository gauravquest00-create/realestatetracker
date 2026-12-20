import { Router } from 'express';
import * as ctrl from '../controllers/settingsController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();
router.use(requireAuth);
router.get('/', ctrl.get);
router.put('/', ctrl.update);
export default router;
