const express = require('express');
const router = express.Router();
const {
  register,
  login,
  getMe,
  forgotPassword,
  resetPassword,
  verifyEmail,
  resendEmailVerification,
} = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { rateLimiter } = require('../middleware/rateLimiter');

// Rate limiter for forgot-password: max 5 requests per 15 minutes per IP
const forgotPasswordLimiter = rateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Too many password reset requests. Please wait a few minutes before trying again.',
});
const resetPasswordLimiter = rateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Too many password reset attempts. Please wait before trying again.',
});
const verifyEmailLimiter = rateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: 'Too many email verification attempts. Please wait before trying again.',
});
const resendEmailVerificationLimiter = rateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 3,
  message: 'Too many verification email requests. Please try again later.',
});
const registrationLimiter = rateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: 'Too many account creation attempts. Please try again later.',
});

router.post('/register', registrationLimiter, register);
router.post('/login', login);
router.get('/me', protect, getMe);
router.post('/forgot-password', forgotPasswordLimiter, forgotPassword);
router.post('/reset-password', resetPasswordLimiter, resetPassword);
router.post('/verify-email', verifyEmailLimiter, verifyEmail);
router.post('/verify-email/resend', protect, resendEmailVerificationLimiter, resendEmailVerification);

module.exports = router;
