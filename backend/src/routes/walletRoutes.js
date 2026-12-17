const express = require('express');
const router = express.Router();
const {
  getWalletBalance,
  getWalletDetails,
  transferToAccount,
} = require('../controllers/walletController');
const { protect } = require('../middleware/auth');

// All wallet routes are protected
router.use(protect);

router.get('/balance', getWalletBalance);
router.get('/', getWalletDetails);
router.post('/transfer-to-account', transferToAccount);

module.exports = router;
