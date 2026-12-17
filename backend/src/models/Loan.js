const mongoose = require('mongoose');

const loanSchema = new mongoose.Schema({
  user: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true,
    index: true 
  },
  name: { 
    type: String, 
    required: [true, 'Loan name is required'],
    trim: true
  },
  type: { 
    type: String, 
    enum: [
      'Personal Loan', 
      'Home Loan', 
      'Car Loan', 
      'Education Loan', 
      'Business Loan', 
      'Credit Loan', 
      'Other Loan'
    ],
    required: [true, 'Loan type is required']
  },
  lenderName: { 
    type: String, 
    required: [true, 'Lender name is required'],
    trim: true
  },
  principalAmount: { 
    type: Number, 
    required: [true, 'Principal amount is required'], 
    min: [1, 'Principal amount must be positive'] 
  },
  interestRate: { 
    type: Number, 
    required: [true, 'Interest rate is required'], 
    min: [0, 'Interest rate cannot be negative'] 
  },
  loanTenure: { 
    type: Number, 
    required: [true, 'Loan tenure is required (in months)'], 
    min: [1, 'Tenure must be at least 1 month'] 
  },
  startDate: { 
    type: Date, 
    required: [true, 'Start date is required'] 
  },
  endDate: { 
    type: Date, 
    required: [true, 'End date is required'] 
  },
  emiAmount: { 
    type: Number, 
    required: true,
    min: [0, 'EMI cannot be negative']
  },
  paymentFrequency: { 
    type: String, 
    enum: ['Monthly', 'Quarterly', 'Yearly'], 
    default: 'Monthly' 
  },
  totalInterest: { 
    type: Number, 
    required: true 
  },
  totalPayableAmount: { 
    type: Number, 
    required: true 
  },
  amountPaid: { 
    type: Number, 
    default: 0,
    min: 0 
  },
  remainingAmount: { 
    type: Number, 
    required: true,
    min: 0 
  },
  nextPaymentDate: { 
    type: Date 
  },
  status: { 
    type: String, 
    enum: ['Active', 'Paid', 'Overdue', 'Closed'], 
    default: 'Active',
    index: true
  },
  linkedAccount: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Account',
    required: false
  },
  notes: { 
    type: String,
    trim: true
  }
}, { 
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Helper calculation method
loanSchema.statics.calculateLoanDetails = function(principal, annualRate, tenureMonths) {
  const P = Number(principal);
  const annualPercentage = Number(annualRate);
  const N = Number(tenureMonths);

  if (P <= 0 || N <= 0 || annualPercentage < 0) {
    throw new Error('Invalid loan parameters for calculation');
  }

  const R = annualPercentage / 1200; // Monthly interest rate
  let emi = 0;

  if (R === 0) {
    emi = P / N;
  } else {
    // Formula: EMI = P × R × (1 + R)^N / ((1 + R)^N - 1)
    const factor = Math.pow(1 + R, N);
    emi = (P * R * factor) / (factor - 1);
  }

  const totalPayableAmount = emi * N;
  const totalInterest = totalPayableAmount - P;

  return {
    emiAmount: Math.round(emi * 100) / 100,
    totalInterest: Math.round(totalInterest * 100) / 100,
    totalPayableAmount: Math.round(totalPayableAmount * 100) / 100,
  };
};

module.exports = mongoose.model('Loan', loanSchema);
