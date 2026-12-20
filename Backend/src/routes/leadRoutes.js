import { Router } from 'express';
import * as ctrl from '../controllers/leadController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const router = Router();
router.use(requireAuth);
router.get('/', ctrl.list);
router.get('/:id', ctrl.getOne);
router.put('/:id', ctrl.update);
router.post('/:id/schedule-stage', ctrl.scheduleStage);
router.post('/:id/notes', ctrl.addNote);
export default router;
