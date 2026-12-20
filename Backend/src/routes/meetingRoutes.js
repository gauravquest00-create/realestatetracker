import { Router } from 'express';
import * as ctrl from '../controllers/meetingController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { validateMeeting } from '../validators/crmValidator.js';

const router = Router();
router.use(requireAuth);
router.get('/', ctrl.list);
router.post('/', validateBody(validateMeeting), ctrl.create);
router.put('/:id', ctrl.update);
router.delete('/:id', ctrl.remove);
export default router;
