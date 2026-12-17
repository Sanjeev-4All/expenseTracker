const express = require('express');
const router = express.Router();
const { transferMoney } = require('../controllers/transferController');
const { protect } = require('../middleware/auth');

router.use(protect);

router.post('/', transferMoney);

module.exports = router;
