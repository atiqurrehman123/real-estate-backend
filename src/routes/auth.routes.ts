import { Router } from 'express';
import {
  register,
  login,
  refresh,
  me,
  updateProfile,
  forgotPassword,
  resetPassword,
  verifyEmail,
  resendVerification,
  changePassword,
} from '../controllers/auth.controller';
import { validate } from '../middleware/validate';
import {
  registerSchema,
  loginSchema,
  updateProfileSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  verifyEmailSchema,
  changePasswordSchema,
} from '../schemas/auth.schema';
import { protect } from '../middleware/auth';
import { authLimiter } from '../middleware/security';

const router = Router();

router.post('/register', authLimiter, validate(registerSchema), register);
router.post('/login', authLimiter, validate(loginSchema), login);
router.post('/refresh', authLimiter, refresh);
router.post('/forgot-password', authLimiter, validate(forgotPasswordSchema), forgotPassword);
router.post('/reset-password', authLimiter, validate(resetPasswordSchema), resetPassword);
router.post('/verify-email', validate(verifyEmailSchema), verifyEmail);
router.post('/resend-verification', protect, resendVerification);
router.patch('/password', protect, validate(changePasswordSchema), changePassword);
router.get('/me', protect, me);
router.patch('/me', protect, validate(updateProfileSchema), updateProfile);

export default router;
