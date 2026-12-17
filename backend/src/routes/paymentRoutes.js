const express = require('express');
const router = express.Router();
const {
  createOrder,
  verifyPayment,
  getPaymentHistory,
  getPaymentById,
  refundPayment,
  handleWebhook,
} = require('../controllers/paymentController');
const { protect } = require('../middleware/auth');
const { rateLimiter } = require('../middleware/rateLimiter');

// Rate limiters for payment creation and verification (20 requests per minute)
const paymentLimiter = rateLimiter({ windowMs: 60 * 1000, max: 20 });

// Webhook endpoint (Raw body / payload directly from gateway)
router.post('/webhook', handleWebhook);

// Protected routes (Requires JWT authentication)
router.post('/create-order', protect, paymentLimiter, createOrder);
router.post('/verify', protect, paymentLimiter, verifyPayment);
router.get('/history', protect, getPaymentHistory);
router.post('/refund', protect, refundPayment);
router.post('/:id/refund', protect, refundPayment);
router.get('/:id', protect, getPaymentById);

module.exports = router;
