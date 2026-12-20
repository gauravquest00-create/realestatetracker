import { Router } from 'express';
import * as ctrl from '../controllers/importExportController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { importFileUpload } from '../middleware/uploadMiddleware.js';

const router = Router();
router.use(requireAuth);
router.post('/import/upload', importFileUpload.single('file'), ctrl.uploadImport);
router.post('/import/:jobId/preview', ctrl.previewImport);
router.post('/import/:jobId/confirm', ctrl.confirmImport);
router.get('/import/jobs', ctrl.listJobs);
router.get('/export', ctrl.exportData);
router.get('/backup', ctrl.downloadBackup);
router.post('/restore', ctrl.restoreBackup);
export default router;
