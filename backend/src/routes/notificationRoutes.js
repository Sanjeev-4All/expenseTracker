const express = require('express');
const router = express.Router();
const {
  getPreferences,
  updatePreferences,
  sendTestEmail,
  getNotificationHistory,
  triggerMonthlyReport,
  sendExpenseReport,
  getFailedMonthlyReports,
  retryFailedMonthlyReport,
} = require('../controllers/notificationController');
const { protect, authorize } = require('../middleware/auth');
const { rateLimiter } = require('../middleware/rateLimiter');

// Rate limiter for test email: maximum 5 requests per minute
const testEmailLimiter = rateLimiter({
  windowMs: 60 * 1000,
  max: 5,
  message: 'Too many test email requests. Please wait a minute before trying again.',
});
const reportEmailLimiter = rateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 3,
  message: 'Too many report email requests. Please try again later.',
});

// All notification routes are protected with JWT
router.use(protect);

router.get('/preferences', getPreferences);
router.put('/preferences', updatePreferences);
router.post('/test', testEmailLimiter, sendTestEmail);
router.get('/history', getNotificationHistory);
router.post('/send-monthly-report', reportEmailLimiter, triggerMonthlyReport);
router.post('/send-report', reportEmailLimiter, sendExpenseReport);
router.get('/admin/monthly-reports/failed', authorize('Admin'), getFailedMonthlyReports);
router.post('/admin/monthly-reports/:id/retry', authorize('Admin'), retryFailedMonthlyReport);

module.exports = router;
