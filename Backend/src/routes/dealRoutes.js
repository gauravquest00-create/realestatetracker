import { Router } from 'express';
import * as ctrl from '../controllers/dealController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { validateDeal } from '../validators/crmValidator.js';

const router = Router();
router.use(requireAuth);
router.get('/', ctrl.list);
router.post('/', validateBody(validateDeal), ctrl.create);
router.put('/:id', ctrl.update);
router.delete('/:id', ctrl.remove);
export default router;
