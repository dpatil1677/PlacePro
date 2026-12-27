import rateLimit from 'express-rate-limit';
import { asyncRouter } from '../utils/asyncRouter.js';
import {
  login,
  register,
  forgotPassword,
  sendPasswordResetOtp,
  verifyPasswordResetOtp,
  resetPasswordWithOtp,
} from '../controllers/authController.js';

const router = asyncRouter();

const limiter = (windowMinutes, max, message) =>
  rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit: max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: { message },
  });

// Per IP. Login counts only failed attempts so normal use is not blocked.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many failed sign-in attempts. Please try again in 15 minutes.' },
});
const registerLimiter = limiter(60, 10, 'Too many accounts created from this network. Please try again later.');
const otpSendLimiter = limiter(60, 5, 'Too many verification code requests. Please try again later.');
const otpVerifyLimiter = limiter(15, 20, 'Too many verification attempts. Please try again later.');

router.post('/login', loginLimiter, login);
router.post('/register', registerLimiter, register);
router.post('/forgot-password', otpSendLimiter, forgotPassword);
router.post('/forgot-password/send-otp', otpSendLimiter, sendPasswordResetOtp);
router.post('/forgot-password/verify-otp', otpVerifyLimiter, verifyPasswordResetOtp);
router.post('/forgot-password/reset-password', otpVerifyLimiter, resetPasswordWithOtp);

export default router;
