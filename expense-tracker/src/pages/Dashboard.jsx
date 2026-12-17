import { useContext, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  Calendar,
  CreditCard,
  Crown,
  HandCoins,
  Landmark,
  PlusCircle,
  Sparkles,
  Users,
  Wallet
} from 'lucide-react';
import { Link } from 'react-router-dom';
import ExpenseChart from '../components/ExpenseChart';
import SummaryCard from '../components/SummaryCard';
import { ExpenseContext } from '../context/ExpenseContext';
import { calculateTotal, filterByMonthYear, formatCurrency } from '../utils/calculations';
import { fetchMySubscription, fetchWalletBalance } from '../utils/paymentApi';
import './Dashboard.css';

const formatMoney = (amount, currency) => formatCurrency(Number(amount) || 0, currency);

const Dashboard = () => {
  const {
    expenses,
    income,
    loans,
    beneficiaries,
    accounts,
    transactions,
    currency
  } = useContext(ExpenseContext);

  const currentDate = new Date();
  const currentMonth = currentDate.getMonth();
  const currentYear = currentDate.getFullYear();

  const totalIncome = calculateTotal(income);
  const totalExpenses = calculateTotal(expenses);
  const expensesThisMonth = filterByMonthYear(expenses, currentMonth, currentYear);
  const totalExpensesThisMonth = calculateTotal(expensesThisMonth);

  const totalLoanPrincipal = loans.reduce(
    (total, loan) => total + Number(loan.principalAmount || loan.principal || 0),
    0
  );
  const totalLoanPaid = loans.reduce(
    (total, loan) => total + Number(loan.amountPaid || 0),
    0
  );
  const remainingLoanBalance = loans.reduce((total, loan) => {
    const payableAmount = Number(loan.totalPayableAmount || loan.totalPayable || 0);
    const paidAmount = Number(loan.amountPaid || 0);
    return total + Math.max(0, payableAmount - paidAmount);
  }, 0);
  const monthlyEMI = loans.reduce((total, loan) => {
    if (loan.status !== 'Active') return total;
    return total + Number(loan.emiAmount || loan.emi || 0);
  }, 0);

  const overdueLoans = loans.filter((loan) => {
    if (loan.status === 'Paid') return false;

    const payableAmount = Number(loan.totalPayableAmount || loan.totalPayable || 0);
    const paidAmount = Number(loan.amountPaid || 0);
    const hasRemainingBalance = payableAmount - paidAmount > 0;
    const paymentIsPastDue = loan.nextPaymentDate && new Date(loan.nextPaymentDate) < currentDate;

    return hasRemainingBalance && (loan.status === 'Overdue' || paymentIsPastDue);
  });

  const beneficiaryPayments = beneficiaries.flatMap((beneficiary) => beneficiary.payments || []);
  const totalBeneficiaryPaid = beneficiaryPayments.reduce(
    (total, payment) => total + Number(payment.amount || 0),
    0
  );
  const beneficiaryPaymentsThisMonth = beneficiaryPayments.filter((payment) => {
    const paymentDate = new Date(payment.paymentDate || payment.date);
    return paymentDate.getMonth() === currentMonth && paymentDate.getFullYear() === currentYear;
  });
  const totalBeneficiaryPaidThisMonth = beneficiaryPaymentsThisMonth.reduce(
    (total, payment) => total + Number(payment.amount || 0),
    0
  );

  const netWorth = accounts.reduce(
    (total, account) => total + Number(account.currentBalance || 0),
    0
  );

  const recentTransactions = useMemo(() => {
    return [...transactions]
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 6);
  }, [transactions]);

  const [subscription, setSubscription] = useState(null);
  const [wallet, setWallet] = useState(null);

  useEffect(() => {
    let isMounted = true;

    const loadDashboardData = async () => {
      try {
        const [subscriptionData, walletData] = await Promise.all([
          fetchMySubscription(),
          fetchWalletBalance()
        ]);

        if (isMounted) {
          setSubscription(subscriptionData);
          setWallet(walletData);
        }
      } catch (error) {
        console.error('Error loading dashboard data:', error);
      }
    };

    loadDashboardData();

    return () => {
      isMounted = false;
    };
  }, []);

  const isPro = subscription?.plan && subscription.plan !== 'Free' && subscription.status === 'active';

  return (
    <div className="dashboard animate-fade-in">
      {/* Header and Quick Actions */}
      <div className="dashboard-header">
        <div>
          <h2>Financial Dashboard</h2>
          <p className="text-muted">Integrated overview of Accounts, Loans, Beneficiaries, and Transactions</p>
        </div>
        <div className="dashboard-actions">
          <Link to="/wallet" className="btn btn-primary">
            <Wallet size={17} />
            <span>Wallet & Add Money</span>
          </Link>
          {isPro ? (
            <div className="btn btn-outline">
              <Crown size={17} className="text-warning" />
              <span>{subscription.plan}</span>
            </div>
          ) : (
            <Link to="/pricing" className="btn btn-upgrade-gold">
              <Crown size={17} />
              <span>Upgrade to Premium</span>
            </Link>
          )}
          <Link to="/accounts" className="btn btn-outline">
            <Landmark size={17} />
            <span>Accounts & Transfer</span>
          </Link>
          <Link to="/add-expense" className="btn btn-outline">
            <PlusCircle size={17} />
            <span>Add Expense</span>
          </Link>
        </div>
      </div>

      {/* Premium Perks Card / Promo Banner */}
      {!isPro && (
        <div className="dashboard-premium-banner animate-fade-in">
          <div className="banner-left">
            <div className="banner-badge">
              <Crown size={16} />
              <span>PRO MEMBERSHIP</span>
            </div>
            <h3>Supercharge Your Expense Tracking with AI & Razorpay Invoicing</h3>
            <p>
              Unlock unlimited accounts, loan EMI amortisation forecasting, and instant downloadable PDF tax receipts. Starting at just ₹299/mo.
            </p>
          </div>
          <div className="banner-right">
            <Link to="/pricing" className="btn btn-gold-solid">
              <Sparkles size={16} />
              <span>Upgrade Now</span>
            </Link>
          </div>
        </div>
      )}

      {/* Overdue Loan EMI Alert */}
      {overdueLoans.length > 0 && (
        <div className="dashboard-alert-banner">
          <AlertTriangle size={20} className="alert-icon" />
          <div className="alert-content">
            <strong>Payment Due Alert:</strong> You have {overdueLoans.length} pending / overdue loan EMI payment(s).
            {' '}
            <Link to="/loans" className="alert-link">
              View EMI Schedule & Pay →
            </Link>
          </div>
        </div>
      )}

      {/* Summary KPI Cards Grid */}
      <div className="summary-grid">
        <SummaryCard
          title="Expense Tracker Wallet"
          amount={formatMoney(wallet?.balance || 0, currency)}
          icon={<CreditCard size={24} />}
          colorClass="icon-primary"
          subtitle="Top-up wallet balance • Razorpay"
        />
        <SummaryCard
          title="Net Portfolio Balance"
          amount={formatMoney(netWorth, currency)}
          icon={<Wallet size={24} />}
          colorClass="icon-primary"
          subtitle={`${accounts.length} active accounts`}
        />
        <SummaryCard
          title="Total Income"
          amount={formatMoney(totalIncome, currency)}
          icon={<ArrowUpCircle size={24} />}
          colorClass="icon-success"
          subtitle="All-time recorded inflow"
        />
        <SummaryCard
          title="Total Expenses"
          amount={formatMoney(totalExpenses, currency)}
          icon={<ArrowDownCircle size={24} />}
          colorClass="icon-danger"
          subtitle="Operational expenses"
        />
        <SummaryCard
          title="This Month's Spend"
          amount={formatMoney(totalExpensesThisMonth, currency)}
          icon={<Calendar size={24} />}
          colorClass="icon-warning"
          subtitle={`${currentDate.toLocaleString('default', { month: 'long' })} outgoings`}
        />
        <SummaryCard
          title="Active Loans Principal"
          amount={formatMoney(totalLoanPrincipal, currency)}
          icon={<HandCoins size={24} />}
          colorClass="icon-primary"
          subtitle={`${loans.length} loan accounts`}
        />
        <SummaryCard
          title="Loan Paid to Date"
          amount={formatMoney(totalLoanPaid, currency)}
          icon={<ArrowUpCircle size={24} />}
          colorClass="icon-success"
          subtitle="Principal & interest cleared"
        />
        <SummaryCard
          title="Remaining Loan Balance"
          amount={formatMoney(remainingLoanBalance, currency)}
          icon={<HandCoins size={24} />}
          colorClass="icon-warning"
          subtitle={`Monthly EMI: ${formatMoney(monthlyEMI, currency)}`}
        />
        <SummaryCard
          title="Beneficiary Payments"
          amount={formatMoney(totalBeneficiaryPaid, currency)}
          icon={<Users size={24} />}
          colorClass="icon-danger"
          subtitle={`This month: ${formatMoney(totalBeneficiaryPaidThisMonth, currency)}`}
        />
      </div>

      {/* Account Balances Quick Row */}
      <div className="accounts-overview-section card">
        <div className="section-title">
          <div>
            <h3>Your Accounts</h3>
            <span>Quick balance check across institutions</span>
          </div>
          <Link to="/accounts" className="view-all">Manage Accounts →</Link>
        </div>
        <div className="accounts-strip-grid">
          {accounts.map((account) => (
            <div key={account.id} className="account-strip-card">
              <div className="strip-top">
                <span className="strip-name">{account.name}</span>
                <span className="strip-type">{account.type.split(' ')[0]}</span>
              </div>
              <strong className={`strip-bal ${account.currentBalance < 0 ? 'text-danger' : 'text-success'}`}>
                {formatMoney(account.currentBalance, account.currency || currency)}
              </strong>
            </div>
          ))}
        </div>
      </div>

      {/* Charts and Central Recent Transactions */}
      <div className="dashboard-content">
        <div className="charts-section">
          <ExpenseChart expenses={expenses} type="category" />
          <ExpenseChart expenses={expenses} type="monthly" />
        </div>

        <div className="recent-transactions card">
          <div className="recent-header">
            <div>
              <h3>Recent Central Transactions</h3>
              <span className="text-muted">Live ledger activity</span>
            </div>
            <Link to="/transactions" className="view-all">View All →</Link>
          </div>

          {recentTransactions.length > 0 ? (
            <div className="transaction-list">
              {recentTransactions.map((transaction) => {
                const isPositive = transaction.type === 'Income' || transaction.type === 'Refund';
                const isTransfer = transaction.type === 'Transfer';
                const amountColorClass = isPositive
                  ? 'text-success'
                  : isTransfer
                  ? 'text-primary'
                  : 'text-danger';
                const amountSign = isPositive ? '+' : isTransfer ? '' : '-';

                return (
                  <div key={transaction.id || transaction.reference} className="transaction-item">
                    <div className="transaction-info">
                      <div className="transaction-title">
                        {transaction.description || transaction.title}
                      </div>
                      <div className="transaction-category text-muted">
                        <span className="txn-type-badge">{transaction.type}</span>
                        <span>{transaction.category}</span>
                        <span>· {new Date(transaction.date).toLocaleDateString()}</span>
                      </div>
                    </div>
                    <div className={`transaction-amount ${amountColorClass}`}>
                      {amountSign}
                      {formatMoney(transaction.amount, currency)}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="empty-state">
              <p className="text-muted">No transactions recorded yet.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
