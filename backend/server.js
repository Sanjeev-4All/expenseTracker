require('dotenv').config();
if (
  process.env.NODE_ENV === 'production' &&
  (!process.env.JWT_SECRET ||
    process.env.JWT_SECRET.length < 32 ||
    /replace_with|secret_jwt_key|your_/i.test(process.env.JWT_SECRET))
) {
  throw new Error('Production requires a unique JWT_SECRET of at least 32 characters.');
}

const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const morgan = require('morgan');

// Import routes
const authRoutes = require('./src/routes/authRoutes');
const accountRoutes = require('./src/routes/accountRoutes');
const transactionRoutes = require('./src/routes/transactionRoutes');
const loanRoutes = require('./src/routes/loanRoutes');
const beneficiaryRoutes = require('./src/routes/beneficiaryRoutes');
const transferRoutes = require('./src/routes/transferRoutes');
const paymentRoutes = require('./src/routes/paymentRoutes');
const subscriptionRoutes = require('./src/routes/subscriptionRoutes');
const adminPaymentRoutes = require('./src/routes/adminPaymentRoutes');
const walletRoutes = require('./src/routes/walletRoutes');
const notificationRoutes = require('./src/routes/notificationRoutes');
const { initMonthlyReportScheduler } = require('./src/services/reportScheduler');
const EmailLog = require('./src/models/EmailLog');
const Transaction = require('./src/models/Transaction');
const MonthlyReport = require('./src/models/MonthlyReport');

const app = express();

// Middleware
app.use(cors());
app.use(
  express.json({
    verify: (req, res, buf) => {
      req.rawBody = buf;
    },
  })
);
if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'));
}

// Database Connection
mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/expense_tracker', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => {
  console.log('MongoDB connected successfully');
  return Promise.all([EmailLog.init(), Transaction.init(), MonthlyReport.init()]);
})
.then(() => {
  // Build the email idempotency index before scheduled delivery begins.
  initMonthlyReportScheduler();
})
.catch(err => console.error('MongoDB connection error:', err));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/accounts', accountRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/loans', loanRoutes);
app.use('/api/beneficiaries', beneficiaryRoutes);
app.use('/api/transfers', transferRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/wallet', walletRoutes);
app.use('/api/subscriptions', subscriptionRoutes);
app.use('/api/admin/payments', adminPaymentRoutes);
app.use('/api/notifications', notificationRoutes);

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'API is running',
    timestamp: new Date(),
    modules: [
      'Auth & Password Reset',
      'Accounts',
      'Transactions',
      'Loans & EMI Schedule',
      'Beneficiaries & Payments',
      'Money Transfers',
      'Payments & Webhooks (Razorpay)',
      'Digital Wallet',
      'Email Notifications & Reports',
      'Subscription Management',
      'Admin Payment Dashboard'
    ]
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error'
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
