import { Router } from 'express';
import * as ctrl from '../controllers/authController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { authRateLimiter } from '../middleware/rateLimitMiddleware.js';
import { validateBody } from '../middleware/validateMiddleware.js';
import { validateChangePassword, validateForgotPassword, validateLogin, validateRegister } from '../validators/authValidator.js';

const router = Router();
router.post('/login', authRateLimiter, validateBody(validateLogin), ctrl.login);
router.post('/register', authRateLimiter, validateBody(validateRegister), ctrl.register);
router.post('/logout', ctrl.logout);
router.get('/me', requireAuth, ctrl.me);
router.post('/forgot-password', authRateLimiter, validateBody(validateForgotPassword), ctrl.forgotPassword);
router.post('/reset-password', authRateLimiter, ctrl.resetPassword);
router.post('/change-password', requireAuth, validateBody(validateChangePassword), ctrl.changePassword);
export default router;
