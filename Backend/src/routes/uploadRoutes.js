import { Router } from 'express';
import { uploadMedia } from '../controllers/uploadController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { mediaFileUpload } from '../middleware/uploadMiddleware.js';

const router = Router();
router.use(requireAuth);
router.post('/media', mediaFileUpload.single('file'), uploadMedia);
export default router;
