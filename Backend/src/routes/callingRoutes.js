import { Router } from 'express';
import multer from 'multer';
import * as ctrl from '../controllers/callingController.js';
import { requireAuth } from '../middleware/authMiddleware.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const router = Router();
router.use(requireAuth);

router.get('/sheets', ctrl.listSheets);
router.post('/sheets/google', ctrl.connectGoogle);
router.post('/sheets/import', upload.single('file'), ctrl.importFile);
router.post('/sheets/:id/sync', ctrl.syncSheet);
router.post('/sheets/:id/retry-sync', ctrl.retrySync);
router.delete('/sheets/:id', ctrl.removeSheet);

router.get('/records', ctrl.listRecords);
router.put('/records/:id', ctrl.updateRecord);
router.post('/records/:id/convert', ctrl.convertRecord);

export default router;
