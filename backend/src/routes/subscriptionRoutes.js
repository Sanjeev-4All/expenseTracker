const express = require('express');
const router = express.Router();
const {
  getMySubscription,
  cancelSubscription,
  getPublicPlans,
} = require('../controllers/subscriptionController');
const { protect } = require('../middleware/auth');

// Public route to view plans
router.get('/plans', getPublicPlans);

// User protected routes
router.get('/me', protect, getMySubscription);
router.post('/cancel', protect, cancelSubscription);

module.exports = router;
