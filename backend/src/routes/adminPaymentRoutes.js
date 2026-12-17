const express = require('express');
const router = express.Router();
const {
  getAdminPayments,
  refundPayment,
} = require('../controllers/paymentController');
const { protect, authorize } = require('../middleware/auth');

// All routes here require Admin role
router.use(protect);
router.use(authorize('Admin'));

router.get('/', getAdminPayments);
router.post('/:id/refund', refundPayment);

module.exports = router;
