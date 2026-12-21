import { Router } from 'express';
import * as ctrl from '../controllers/prospectController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { validateProspect } from '../validators/crmValidator.js';

const router = Router();
router.use(requireAuth);
router.get('/', ctrl.list);
router.post('/', validateBody(validateProspect), ctrl.create);
router.get('/:id', ctrl.getOne);
router.put('/:id', ctrl.update);
router.post('/:id/notes', ctrl.addNote);
router.post('/:id/convert', ctrl.convert);
router.post('/:id/mark-lost', ctrl.markLost);
router.post('/:id/restore', ctrl.restore);
router.delete('/:id', ctrl.remove);
export default router;
