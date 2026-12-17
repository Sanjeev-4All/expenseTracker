const express = require('express');
const router = express.Router();
const {
  getTransactions,
  getTransactionById,
  createTransaction,
  getTransactionSummary,
  syncSavedTransactions,
  syncTransaction,
  deleteSyncedTransaction,
} = require('../controllers/transactionController');
const { protect } = require('../middleware/auth');
const { rateLimiter } = require('../middleware/rateLimiter');

const syncLimiter = rateLimiter({
  windowMs: 60 * 1000,
  max: 60,
  message: 'Too many transaction synchronization requests. Please wait before trying again.',
});

router.use(protect);

router.get('/summary', getTransactionSummary);
router.put('/sync', syncLimiter, syncSavedTransactions);
router.put('/sync/:clientId', syncLimiter, syncTransaction);
router.delete('/sync/:clientId', syncLimiter, deleteSyncedTransaction);

router.route('/')
  .get(getTransactions)
  .post(createTransaction);

router.route('/:id')
  .get(getTransactionById);

module.exports = router;
