const express = require('express');
const router = express.Router();
const {
  getBeneficiaries,
  getBeneficiaryById,
  createBeneficiary,
  updateBeneficiary,
  deleteBeneficiary,
  payBeneficiary,
  getPaymentHistory
} = require('../controllers/beneficiaryController');
const { protect } = require('../middleware/auth');

router.use(protect);

router.route('/')
  .get(getBeneficiaries)
  .post(createBeneficiary);

router.route('/:id')
  .get(getBeneficiaryById)
  .put(updateBeneficiary)
  .delete(deleteBeneficiary);

router.post('/:id/pay', payBeneficiary);
router.get('/:id/payments', getPaymentHistory);

module.exports = router;
