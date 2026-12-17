const express = require('express');
const router = express.Router();
const {
  getLoans,
  getLoanById,
  createLoan,
  getLoanSchedule,
  addRepayment,
  getRepayments,
  deleteRepayment,
  deleteLoan
} = require('../controllers/loanController');
const { protect } = require('../middleware/auth');

router.use(protect);

router.route('/')
  .get(getLoans)
  .post(createLoan);

router.route('/:id')
  .get(getLoanById)
  .delete(deleteLoan);

router.get('/:id/schedule', getLoanSchedule);

router.route('/:id/repayments')
  .get(getRepayments)
  .post(addRepayment);

router.delete('/repayments/:repaymentId', deleteRepayment);

module.exports = router;
