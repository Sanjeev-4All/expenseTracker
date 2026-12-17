/**
 * Reusable, Mobile-Friendly HTML Email Templates for ExpenseTrack
 * Features professional typography, responsive layouts, and automatic HTML entity escaping.
 */

// Helper to escape user inputs before inserting into HTML
const escapeHtml = (str) => {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

const getFrontendUrl = () => {
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
  let parsedUrl;
  try {
    parsedUrl = new URL(frontendUrl);
  } catch {
    throw new Error('FRONTEND_URL must be a valid HTTP or HTTPS URL');
  }
  if (
    !['http:', 'https:'].includes(parsedUrl.protocol) ||
    parsedUrl.username ||
    parsedUrl.password ||
    parsedUrl.search ||
    parsedUrl.hash
  ) {
    throw new Error('FRONTEND_URL must be a valid HTTP or HTTPS URL');
  }
  return parsedUrl.toString().replace(/\/+$/, '');
};

// Base layout wrapper with common header, branding, and footer
const wrapTemplate = ({ title, preheader = '', content }) => {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      background-color: #0f172a;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      color: #334155;
      -webkit-font-smoothing: antialiased;
    }
    .wrapper {
      width: 100%;
      background-color: #0f172a;
      padding: 40px 0;
    }
    .container {
      max-width: 600px;
      margin: 0 auto;
      background-color: #ffffff;
      border-radius: 16px;
      overflow: hidden;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.25);
    }
    .header {
      background: linear-gradient(135deg, #1e1b4b 0%, #312e81 50%, #4338ca 100%);
      padding: 32px 40px;
      text-align: center;
      color: #ffffff;
    }
    .logo-badge {
      display: inline-block;
      background: rgba(255, 255, 255, 0.15);
      padding: 8px 16px;
      border-radius: 20px;
      font-size: 13px;
      font-weight: 600;
      letter-spacing: 1px;
      text-transform: uppercase;
      color: #c7d2fe;
      margin-bottom: 12px;
    }
    .header h1 {
      margin: 0;
      font-size: 24px;
      font-weight: 700;
      letter-spacing: -0.5px;
    }
    .content {
      padding: 36px 40px;
      background-color: #ffffff;
    }
    .greeting {
      font-size: 18px;
      font-weight: 600;
      color: #0f172a;
      margin-top: 0;
      margin-bottom: 16px;
    }
    .paragraph {
      font-size: 15px;
      line-height: 1.6;
      color: #475569;
      margin-bottom: 20px;
    }
    .card-highlight {
      background-color: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 20px 24px;
      margin: 24px 0;
    }
    .data-row {
      display: flex;
      justify-content: space-between;
      padding: 10px 0;
      border-bottom: 1px solid #f1f5f9;
      font-size: 14px;
    }
    .data-row:last-child {
      border-bottom: none;
    }
    .data-label {
      color: #64748b;
      font-weight: 500;
    }
    .data-value {
      color: #0f172a;
      font-weight: 600;
      text-align: right;
    }
    .amount-badge {
      font-size: 26px;
      font-weight: 800;
      color: #4338ca;
      font-family: monospace;
      margin: 8px 0;
    }
    .btn {
      display: inline-block;
      background: linear-gradient(135deg, #4f46e5 0%, #4338ca 100%);
      color: #ffffff !important;
      font-size: 15px;
      font-weight: 600;
      text-decoration: none;
      padding: 14px 28px;
      border-radius: 10px;
      margin: 16px 0;
      text-align: center;
      box-shadow: 0 4px 12px rgba(79, 70, 229, 0.3);
    }
    .alert-banner {
      border-radius: 10px;
      padding: 16px 20px;
      margin: 20px 0;
      font-size: 14px;
      line-height: 1.5;
    }
    .alert-warning {
      background-color: #fffbeb;
      border: 1px solid #fde68a;
      color: #b45309;
    }
    .alert-danger {
      background-color: #fef2f2;
      border: 1px solid #fecaca;
      color: #b91c1c;
    }
    .alert-success {
      background-color: #ecfdf5;
      border: 1px solid #a7f3d0;
      color: #047857;
    }
    .footer {
      background-color: #f8fafc;
      padding: 24px 40px;
      text-align: center;
      border-top: 1px solid #e2e8f0;
      font-size: 12px;
      color: #94a3b8;
      line-height: 1.6;
    }
    .footer a {
      color: #6366f1;
      text-decoration: none;
    }
    @media only screen and (max-width: 600px) {
      .container { border-radius: 0; }
      .content { padding: 24px 20px; }
      .header { padding: 24px 20px; }
      .footer { padding: 20px; }
    }
  </style>
</head>
<body>
  <div style="display:none;font-size:1px;color:#0f172a;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;">
    ${escapeHtml(preheader)}
  </div>
  <div class="wrapper">
    <div class="container">
      <div class="header">
        <div class="logo-badge">ExpenseTrack</div>
        <h1>${escapeHtml(title)}</h1>
      </div>
      <div class="content">
        ${content}
      </div>
      <div class="footer">
        <p>This automated email was sent by <strong>ExpenseTrack</strong> according to your notification settings.</p>
        <p>Manage notification preferences or unsubscribe at any time in your <a href="${escapeHtml(`${getFrontendUrl()}/settings`)}">Account Settings</a>.</p>
        <p>&copy; ${new Date().getFullYear()} ExpenseTrack Technologies. All rights reserved.</p>
      </div>
    </div>
  </div>
</body>
</html>`;
};

// 1. Welcome Email Template
const welcomeTemplate = ({ name, email }) => {
  const loginUrl = `${getFrontendUrl()}/login`;
  return wrapTemplate({
    title: 'Welcome to ExpenseTrack!',
    preheader: 'Your smart financial tracker is ready to go.',
    content: `
      <h2 class="greeting">Hello, ${escapeHtml(name)}! 👋</h2>
      <p class="paragraph">
        Welcome to <strong>ExpenseTrack</strong>. We are thrilled to help you take complete control of your finances, track daily expenditures, manage loans and EMIs, and build healthier spending habits.
      </p>

      <div class="card-highlight">
        <h3 style="margin-top:0;font-size:16px;color:#0f172a;">Quick Start Checklist:</h3>
        <ul style="padding-left:20px;color:#475569;font-size:14px;line-height:1.7;margin-bottom:0;">
          <li>Log your opening account balances (Cash, Bank, Savings).</li>
          <li>Set up your monthly spending budget in notification preferences.</li>
          <li>Log daily expenses or top-up your secure ExpenseTrack Wallet.</li>
          <li>Track Loan EMI amortisation schedules and beneficiary payments.</li>
        </ul>
      </div>

      <div style="text-align: center; margin: 28px 0;">
        <a href="${escapeHtml(loginUrl)}" class="btn">Access Your Dashboard →</a>
      </div>

      <p class="paragraph" style="font-size:13px;color:#64748b;">
        Need assistance or have questions? Our support team is always ready to assist you.
      </p>
    `,
  });
};

const emailVerificationTemplate = ({ name, verificationUrl }) => wrapTemplate({
  title: 'Verify your email address',
  preheader: 'Confirm your email address to receive private financial reports.',
  content: `
    <h2 class="greeting">Hello ${escapeHtml(name)},</h2>
    <p class="paragraph">Confirm this email address to enable private expense notifications and emailed reports.</p>
    <div style="text-align:center;margin:28px 0;">
      <a href="${escapeHtml(verificationUrl)}" class="btn">Verify Email Address</a>
    </div>
    <p class="paragraph">This link expires in 24 hours. If you did not create this account, you can ignore this message.</p>
  `,
});

// 2. Expense Confirmation Email Template
const expenseConfirmationTemplate = ({
  name,
  amount,
  currency = '₹',
  category,
  date,
  paymentMethod,
  description,
  monthlyTotal,
  timeZone = 'UTC',
}) => {
  const appUrl = `${getFrontendUrl()}/expenses`;
  const formattedDate = date
    ? new Date(date).toLocaleDateString('en-IN', { dateStyle: 'medium', timeZone })
    : new Date().toLocaleDateString('en-IN', { timeZone });

  return wrapTemplate({
    title: 'Expense Recorded',
    preheader: `Expense of ${currency}${amount} in ${category} logged successfully.`,
    content: `
      <h2 class="greeting">Hello ${escapeHtml(name)},</h2>
      <p class="paragraph">A new expense transaction has been successfully recorded in your ExpenseTrack account.</p>

      <div class="card-highlight" style="text-align:center;">
        <div style="font-size:13px;color:#64748b;text-transform:uppercase;letter-spacing:1px;font-weight:600;">Expense Amount</div>
        <div class="amount-badge" style="color:#ef4444;">-${currency}${Number(amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
        <div style="font-size:14px;color:#475569;margin-top:4px;"><strong>${escapeHtml(category)}</strong></div>
      </div>

      <table style="width:100%;border-collapse:collapse;margin:20px 0;font-size:14px;">
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:10px 0;color:#64748b;">Date:</td>
          <td style="padding:10px 0;text-align:right;font-weight:600;color:#0f172a;">${escapeHtml(formattedDate)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:10px 0;color:#64748b;">Payment Method:</td>
          <td style="padding:10px 0;text-align:right;font-weight:600;color:#0f172a;">${escapeHtml(paymentMethod || 'Bank Transfer')}</td>
        </tr>
        ${description ? `
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:10px 0;color:#64748b;">Description:</td>
          <td style="padding:10px 0;text-align:right;font-weight:600;color:#0f172a;">${escapeHtml(description)}</td>
        </tr>` : ''}
        ${monthlyTotal ? `
        <tr style="background:#f8fafc;">
          <td style="padding:12px 8px;color:#0f172a;font-weight:600;">Total Spending This Month:</td>
          <td style="padding:12px 8px;text-align:right;font-weight:700;color:#4338ca;">${currency}${Number(monthlyTotal).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
        </tr>` : ''}
      </table>

      <div style="text-align: center; margin: 24px 0;">
        <a href="${escapeHtml(appUrl)}" class="btn">View All Expenses →</a>
      </div>
    `,
  });
};

// 3. Income Confirmation Email Template
const incomeConfirmationTemplate = ({
  name,
  amount,
  currency = '₹',
  category,
  date,
  paymentMethod,
  description,
}) => {
  const appUrl = `${getFrontendUrl()}/transactions`;
  const formattedDate = date ? new Date(date).toLocaleDateString('en-IN', { dateStyle: 'medium' }) : new Date().toLocaleDateString('en-IN');

  return wrapTemplate({
    title: 'Income Recorded',
    preheader: `Income of ${currency}${amount} added to your account.`,
    content: `
      <h2 class="greeting">Hello ${escapeHtml(name)},</h2>
      <p class="paragraph">Great news! A new income transaction has been successfully credited and recorded in your records.</p>

      <div class="card-highlight" style="text-align:center;">
        <div style="font-size:13px;color:#64748b;text-transform:uppercase;letter-spacing:1px;font-weight:600;">Income Amount</div>
        <div class="amount-badge" style="color:#10b981;">+${currency}${Number(amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
        <div style="font-size:14px;color:#475569;margin-top:4px;"><strong>${escapeHtml(category || 'Income')}</strong></div>
      </div>

      <table style="width:100%;border-collapse:collapse;margin:20px 0;font-size:14px;">
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:10px 0;color:#64748b;">Date:</td>
          <td style="padding:10px 0;text-align:right;font-weight:600;color:#0f172a;">${escapeHtml(formattedDate)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:10px 0;color:#64748b;">Source / Method:</td>
          <td style="padding:10px 0;text-align:right;font-weight:600;color:#0f172a;">${escapeHtml(paymentMethod || 'Bank Deposit')}</td>
        </tr>
        ${description ? `
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:10px 0;color:#64748b;">Notes / Description:</td>
          <td style="padding:10px 0;text-align:right;font-weight:600;color:#0f172a;">${escapeHtml(description)}</td>
        </tr>` : ''}
      </table>

      <div style="text-align: center; margin: 24px 0;">
        <a href="${escapeHtml(appUrl)}" class="btn">View Transactions →</a>
      </div>
    `,
  });
};

// 4. Payment Confirmation Email Template (Razorpay / Wallet Top-up)
const paymentConfirmationTemplate = ({
  name,
  holderName,
  amount,
  currency = '₹',
  orderId,
  paymentId,
  receiptNumber,
  paymentType,
  paymentMethod,
  walletBalance,
  date,
}) => {
  const receiptUrl = `${getFrontendUrl()}/payment-history`;
  const formattedDate = date ? new Date(date).toLocaleString('en-IN') : new Date().toLocaleString('en-IN');

  return wrapTemplate({
    title: 'Payment Confirmed',
    preheader: `Payment of ${currency}${amount} successfully verified and credited.`,
    content: `
      <h2 class="greeting">Hello ${escapeHtml(name)},</h2>
      <div class="alert-banner alert-success">
        ✓ <strong>Payment Verified:</strong> Your transaction was confirmed by Razorpay.
      </div>

      <div class="card-highlight" style="text-align:center;">
        <div style="font-size:13px;color:#64748b;text-transform:uppercase;letter-spacing:1px;font-weight:600;">
          ${paymentType === 'wallet_topup' ? 'Wallet Credit Amount' : 'Amount Paid'}
        </div>
        <div class="amount-badge">${currency}${Number(amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
        <div style="font-size:13px;color:#10b981;font-weight:600;">Status: Successful</div>
      </div>

      <table style="width:100%;border-collapse:collapse;margin:20px 0;font-size:14px;">
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:10px 0;color:#64748b;">Payment Holder:</td>
          <td style="padding:10px 0;text-align:right;font-weight:600;color:#0f172a;">${escapeHtml(holderName || name)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:10px 0;color:#64748b;">Payment ID:</td>
          <td style="padding:10px 0;text-align:right;font-weight:600;color:#0f172a;font-family:monospace;">${escapeHtml(paymentId || 'pay_sb_simulation')}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:10px 0;color:#64748b;">Order ID:</td>
          <td style="padding:10px 0;text-align:right;font-weight:600;color:#0f172a;font-family:monospace;">${escapeHtml(orderId || 'N/A')}</td>
        </tr>
        ${receiptNumber ? `
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:10px 0;color:#64748b;">Receipt Number:</td>
          <td style="padding:10px 0;text-align:right;font-weight:600;color:#0f172a;font-family:monospace;">${escapeHtml(receiptNumber)}</td>
        </tr>` : ''}
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:10px 0;color:#64748b;">Payment Method:</td>
          <td style="padding:10px 0;text-align:right;font-weight:600;color:#0f172a;">${escapeHtml(paymentMethod || 'UPI / Card')}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:10px 0;color:#64748b;">Date & Time:</td>
          <td style="padding:10px 0;text-align:right;font-weight:600;color:#0f172a;">${escapeHtml(formattedDate)}</td>
        </tr>
        ${walletBalance !== undefined ? `
        <tr style="background:#f8fafc;">
          <td style="padding:12px 8px;color:#0f172a;font-weight:600;">Updated Wallet Balance:</td>
          <td style="padding:12px 8px;text-align:right;font-weight:700;color:#4338ca;">${currency}${Number(walletBalance).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
        </tr>` : ''}
      </table>

      <div style="text-align: center; margin: 24px 0;">
        <a href="${escapeHtml(receiptUrl)}" class="btn">Download Official Receipt →</a>
      </div>
    `,
  });
};

// 5. Budget Warning Email Template (80% or 100%)
const budgetAlertTemplate = ({
  name,
  alertLevel,
  percentage,
  currentSpending,
  budgetLimit,
  currency = '₹',
}) => {
  const is100 = Number(alertLevel) >= 100;
  const appUrl = `${getFrontendUrl()}/reports`;

  return wrapTemplate({
    title: is100 ? '⚠️ Budget Exceeded Alert' : '⚡ 80% Budget Warning',
    preheader: is100 ? `You have reached 100% of your monthly budget of ${currency}${budgetLimit}.` : `You have spent 80% of your monthly budget.`,
    content: `
      <h2 class="greeting">Hello ${escapeHtml(name)},</h2>
      
      <div class="alert-banner ${is100 ? 'alert-danger' : 'alert-warning'}">
        <strong>${is100 ? 'Budget Limit Reached!' : 'Budget Warning Alert:'}</strong>
        You have utilized <strong>${escapeHtml(percentage)}%</strong> of your monthly spending budget.
      </div>

      <div class="card-highlight">
        <div style="display:flex;justify-content:space-between;margin-bottom:8px;font-size:14px;color:#475569;">
          <span>Monthly Spending Progress:</span>
          <strong>${percentage}%</strong>
        </div>
        <div style="width:100%;height:10px;background:#e2e8f0;border-radius:5px;overflow:hidden;margin-bottom:16px;">
          <div style="width:${Math.min(100, Number(percentage))}%;height:100%;background:${is100 ? '#ef4444' : '#f59e0b'};border-radius:5px;"></div>
        </div>

        <table style="width:100%;font-size:14px;">
          <tr>
            <td style="color:#64748b;padding:6px 0;">Configured Budget:</td>
            <td style="text-align:right;font-weight:600;color:#0f172a;">${currency}${Number(budgetLimit).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
          </tr>
          <tr>
            <td style="color:#64748b;padding:6px 0;">Current Spending:</td>
            <td style="text-align:right;font-weight:700;color:${is100 ? '#ef4444' : '#d97706'};">${currency}${Number(currentSpending).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
          </tr>
          <tr>
            <td style="color:#64748b;padding:6px 0;">Remaining Margin:</td>
            <td style="text-align:right;font-weight:600;color:#0f172a;">${currency}${Math.max(0, budgetLimit - currentSpending).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
          </tr>
        </table>
      </div>

      <p class="paragraph">
        Review your expenses to prioritize essential purchases and keep your monthly savings on track.
      </p>

      <div style="text-align: center; margin: 24px 0;">
        <a href="${escapeHtml(appUrl)}" class="btn">Review Spending Breakdown →</a>
      </div>
    `,
  });
};

// 6. Monthly Expense Report Email Template
const monthlyReportTemplate = ({
  name,
  monthName,
  totalIncome,
  totalExpenses,
  savings,
  topCategories = [],
  currency = '₹',
}) => {
  const appUrl = `${getFrontendUrl()}/reports`;

  return wrapTemplate({
    title: `Monthly Financial Statement: ${monthName}`,
    preheader: `Your ${monthName} financial summary is ready: ${currency}${totalExpenses} spent.`,
    content: `
      <h2 class="greeting">Hello ${escapeHtml(name)},</h2>
      <p class="paragraph">
        Here is your official automated financial performance report for <strong>${escapeHtml(monthName)}</strong>.
      </p>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:20px 0;">
        <div style="background:#ecfdf5;border:1px solid #a7f3d0;border-radius:10px;padding:16px;text-align:center;">
          <div style="font-size:12px;color:#047857;text-transform:uppercase;font-weight:600;">Total Income</div>
          <div style="font-size:20px;font-weight:800;color:#065f46;margin-top:4px;">+${currency}${Number(totalIncome).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
        </div>
        <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:10px;padding:16px;text-align:center;">
          <div style="font-size:12px;color:#b91c1c;text-transform:uppercase;font-weight:600;">Total Expenses</div>
          <div style="font-size:20px;font-weight:800;color:#991b1b;margin-top:4px;">-${currency}${Number(totalExpenses).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</div>
        </div>
      </div>

      <div class="card-highlight" style="text-align:center;">
        <div style="font-size:12px;color:#64748b;text-transform:uppercase;font-weight:600;">Net Monthly Savings / Balance</div>
        <div class="amount-badge" style="color:${savings >= 0 ? '#10b981' : '#ef4444'};">
          ${savings >= 0 ? '+' : ''}${currency}${Number(savings).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
        </div>
      </div>

      ${topCategories && topCategories.length > 0 ? `
      <h3 style="font-size:15px;color:#0f172a;margin-top:24px;margin-bottom:12px;">Top Spending Categories:</h3>
      <table style="width:100%;border-collapse:collapse;margin-bottom:20px;font-size:14px;">
        ${topCategories.map((c) => `
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:10px 0;color:#334155;"><strong>${escapeHtml(c.category)}</strong></td>
          <td style="padding:10px 0;text-align:right;font-weight:600;color:#0f172a;">${currency}${Number(c.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
        </tr>`).join('')}
      </table>
      ` : ''}

      <div style="text-align: center; margin: 28px 0;">
        <a href="${escapeHtml(appUrl)}" class="btn">Explore Interactive Charts →</a>
      </div>
    `,
  });
};

const expenseReportTemplate = ({
  name,
  periodLabel,
  totalIncome,
  totalExpenses,
  remainingBalance,
  savings,
  savingsRate,
  previousMonthExpenses,
  expenseChange,
  expenseChangePercent,
  categories = [],
  topCategories = [],
  recentTransactions = [],
  budgetLimit,
  budgetUtilization,
  budgetStatus,
  currency = '₹',
  startDate,
  endDate,
  avgDailySpend,
  highestExpense,
  transactionCount,
}) => {
  const appUrl = `${getFrontendUrl()}/reports`;
  const formatAmount = (value) => `${currency}${Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

  const netSavings = savings !== undefined ? savings : (totalIncome || 0) - (totalExpenses || 0);
  const calculatedSavingsRate = savingsRate !== undefined
    ? savingsRate
    : (totalIncome > 0 ? ((netSavings / totalIncome) * 100) : 0);

  const isOverBudget = budgetStatus === 'Over budget' || (budgetLimit > 0 && totalExpenses > budgetLimit);
  const isBudgetWarning = !isOverBudget && budgetUtilization !== null && Number(budgetUtilization) >= 80;

  return wrapTemplate({
    title: `Monthly Financial Statement: ${periodLabel}`,
    preheader: `Your report for ${periodLabel} is ready: ${formatAmount(totalExpenses)} spent, ${formatAmount(netSavings)} saved.`,
    content: `
      <h2 class="greeting">Hello ${escapeHtml(name)},</h2>
      <p class="paragraph">Here is your comprehensive monthly financial statement for <strong>${escapeHtml(periodLabel)}</strong>.</p>

      ${isOverBudget ? `
      <div class="alert-banner alert-danger" style="margin-bottom:20px;">
        ⚠️ <strong>Budget Exceeded:</strong> You have exceeded your monthly budget of ${formatAmount(budgetLimit)}. Current spending is ${budgetUtilization ? `${Number(budgetUtilization).toFixed(1)}%` : 'over limit'}.
      </div>` : isBudgetWarning ? `
      <div class="alert-banner alert-warning" style="margin-bottom:20px;">
        ⚡ <strong>Budget Warning:</strong> You have utilized ${Number(budgetUtilization).toFixed(1)}% of your monthly budget limit (${formatAmount(budgetLimit)}).
      </div>` : ''}

      <!-- 4-Card Summary Grid -->
      <table role="presentation" style="width:100%;border-collapse:separate;border-spacing:8px;margin:12px -8px 20px -8px;">
        <tr>
          <td style="background:#ecfdf5;padding:16px;border-radius:12px;text-align:center;width:50%;border:1px solid #a7f3d0;">
            <div style="font-size:11px;color:#047857;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;">TOTAL INCOME</div>
            <strong style="font-size:20px;color:#065f46;display:block;margin-top:4px;">+${formatAmount(totalIncome)}</strong>
          </td>
          <td style="background:#fef2f2;padding:16px;border-radius:12px;text-align:center;width:50%;border:1px solid #fecaca;">
            <div style="font-size:11px;color:#b91c1c;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;">TOTAL EXPENSES</div>
            <strong style="font-size:20px;color:#991b1b;display:block;margin-top:4px;">-${formatAmount(totalExpenses)}</strong>
          </td>
        </tr>
        <tr>
          <td style="background:#f0f9ff;padding:16px;border-radius:12px;text-align:center;width:50%;border:1px solid #bae6fd;">
            <div style="font-size:11px;color:#0369a1;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;">NET SAVINGS</div>
            <strong style="font-size:20px;color:${netSavings >= 0 ? '#0284c7' : '#dc2626'};display:block;margin-top:4px;">
              ${netSavings >= 0 ? '+' : ''}${formatAmount(netSavings)}
            </strong>
          </td>
          <td style="background:#faf5ff;padding:16px;border-radius:12px;text-align:center;width:50%;border:1px solid #e9d5ff;">
            <div style="font-size:11px;color:#7e22ce;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;">SAVINGS RATE</div>
            <strong style="font-size:20px;color:#6b21a8;display:block;margin-top:4px;">
              ${Number(calculatedSavingsRate).toFixed(1)}%
            </strong>
          </td>
        </tr>
      </table>

      <!-- Month-over-Month Comparison -->
      ${previousMonthExpenses !== undefined && previousMonthExpenses !== null ? `
      <div class="card-highlight" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:16px 20px;margin:20px 0;">
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:14px;">
          <span style="color:#64748b;font-weight:500;">Previous Month Comparison:</span>
          <strong style="color:${expenseChange <= 0 ? '#10b981' : '#ef4444'};font-size:14px;">
            ${expenseChange <= 0 ? '↓ Lower spending by ' : '↑ Higher spending by '}
            ${formatAmount(Math.abs(expenseChange || 0))}
            ${expenseChangePercent !== null && expenseChangePercent !== undefined ? ` (${Math.abs(Number(expenseChangePercent)).toFixed(1)}%)` : ''}
          </strong>
        </div>
        <div style="font-size:12px;color:#94a3b8;margin-top:4px;">
          Previous Month Total: ${formatAmount(previousMonthExpenses)}
        </div>
      </div>` : ''}

      <!-- Financial Metrics & Budget Status -->
      <div class="card-highlight">
        <div class="data-row"><span class="data-label">Remaining Balance</span><span class="data-value">${formatAmount(remainingBalance)}</span></div>
        <div class="data-row"><span class="data-label">Monthly Budget</span><span class="data-value">${budgetLimit ? formatAmount(budgetLimit) : 'Not set'}</span></div>
        <div class="data-row"><span class="data-label">Budget Utilization</span><span class="data-value">${budgetUtilization === null || budgetUtilization === undefined ? 'Not set' : `${Number(budgetUtilization).toFixed(1)}%`}</span></div>
        <div class="data-row"><span class="data-label">Budget Status</span><span class="data-value">${escapeHtml(budgetStatus || 'Not set')}</span></div>
        ${avgDailySpend ? `<div class="data-row"><span class="data-label">Average Daily Spending</span><span class="data-value">${formatAmount(avgDailySpend)}</span></div>` : ''}
        ${transactionCount ? `<div class="data-row"><span class="data-label">Total Transactions</span><span class="data-value">${transactionCount}</span></div>` : ''}
      </div>

      <!-- Category Breakdown -->
      ${categories.length ? `
        <h3 style="font-size:16px;color:#0f172a;margin-top:24px;margin-bottom:12px;">Category-Wise Spending Breakdown</h3>
        <table style="width:100%;border-collapse:collapse;margin-bottom:20px;font-size:14px;">
          ${categories.map(({ category, amount }) => {
            const pct = totalExpenses > 0 ? Math.round((amount / totalExpenses) * 100) : 0;
            return `
            <tr style="border-bottom:1px solid #f1f5f9;">
              <td style="padding:10px 0;color:#334155;width:40%;">
                <strong>${escapeHtml(category || 'General')}</strong>
                <span style="font-size:12px;color:#64748b;margin-left:6px;">(${pct}%)</span>
              </td>
              <td style="padding:10px 0;width:35%;">
                <div style="width:100%;height:8px;background:#e2e8f0;border-radius:4px;overflow:hidden;">
                  <div style="width:${pct}%;height:100%;background:#4f46e5;border-radius:4px;"></div>
                </div>
              </td>
              <td style="padding:10px 0;text-align:right;font-weight:600;color:#0f172a;width:25%;">${formatAmount(amount)}</td>
            </tr>`;
          }).join('')}
        </table>` : '<p class="paragraph">No expenses were recorded in this period.</p>'}

      <!-- Top Spending Categories -->
      ${topCategories.length ? `
        <div style="background:#f8fafc;border-left:4px solid #4f46e5;padding:12px 16px;border-radius:0 8px 8px 0;margin:16px 0;">
          <h4 style="margin:0 0 6px 0;font-size:13px;color:#4338ca;text-transform:uppercase;letter-spacing:0.5px;">Top Spending Categories</h4>
          <p style="margin:0;font-size:14px;color:#334155;">${topCategories.map(({ category, amount }) => `<strong>${escapeHtml(category || 'General')}</strong> (${formatAmount(amount)})`).join(' &bull; ')}</p>
        </div>` : ''}

      <!-- Highest Single Expense Insight -->
      ${highestExpense && highestExpense.amount ? `
        <div style="background:#fffbeb;border:1px solid #fef3c7;border-radius:8px;padding:12px 16px;margin:16px 0;font-size:13px;color:#92400e;">
          📌 <strong>Highest Single Purchase:</strong> ${formatAmount(highestExpense.amount)} in <em>${escapeHtml(highestExpense.category || 'General')}</em>${highestExpense.description ? ` (${escapeHtml(highestExpense.description)})` : ''}
        </div>` : ''}

      <!-- Recent Transactions -->
      ${recentTransactions.length ? `
        <h3 style="font-size:16px;color:#0f172a;margin-top:24px;margin-bottom:12px;">Recent Transactions</h3>
        <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:20px;">
          ${recentTransactions.map((item) => `
            <tr style="border-bottom:1px solid #f1f5f9;">
              <td style="padding:9px 4px;color:#334155;">
                <strong>${escapeHtml(item.date)}</strong> &bull; ${escapeHtml(item.category || 'General')}
                ${item.description ? `<br><span style="color:#64748b;font-size:12px;">${escapeHtml(item.description)}</span>` : ''}
              </td>
              <td style="padding:9px 4px;text-align:right;white-space:nowrap;font-weight:600;color:${item.type === 'Income' ? '#059669' : '#0f172a'};">
                ${item.type === 'Income' ? '+' : '-'}${formatAmount(item.amount)}
              </td>
            </tr>`).join('')}
        </table>` : ''}

      <!-- Dashboard Button -->
      <div style="text-align:center;margin:32px 0;">
        <a href="${escapeHtml(appUrl)}" class="btn" style="background:#4f46e5;color:#ffffff;padding:12px 28px;text-decoration:none;border-radius:8px;font-weight:600;display:inline-block;">Open Expense Tracker Dashboard &rarr;</a>
      </div>
    `,
  });
};

const expenseReportTextTemplate = ({
  name,
  periodLabel,
  totalIncome,
  totalExpenses,
  remainingBalance,
  savings,
  savingsRate,
  previousMonthExpenses,
  expenseChange,
  expenseChangePercent,
  categories = [],
  topCategories = [],
  recentTransactions = [],
  budgetLimit,
  budgetUtilization,
  budgetStatus,
  currency = 'INR ',
  startDate,
  endDate,
  avgDailySpend,
  highestExpense,
  transactionCount,
}) => {
  const formatAmount = (value) => `${currency}${Number(value || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

  const netSavings = savings !== undefined ? savings : (totalIncome || 0) - (totalExpenses || 0);
  const calculatedSavingsRate = savingsRate !== undefined
    ? savingsRate
    : (totalIncome > 0 ? ((netSavings / totalIncome) * 100) : 0);

  const lines = [
    `Hello ${name || 'there'},`,
    '',
    `Your financial statement for ${periodLabel} (${startDate || ''} to ${endDate || ''}) is ready.`,
    '',
    'FINANCIAL SUMMARY',
    `Total income: ${formatAmount(totalIncome)}`,
    `Total expenses: ${formatAmount(totalExpenses)}`,
    `Net savings: ${netSavings >= 0 ? '+' : ''}${formatAmount(netSavings)}`,
    `Savings rate: ${Number(calculatedSavingsRate).toFixed(1)}%`,
    `Remaining balance: ${formatAmount(remainingBalance)}`,
    `Monthly budget: ${budgetLimit ? formatAmount(budgetLimit) : 'Not set'}`,
    `Budget utilization: ${budgetUtilization === null || budgetUtilization === undefined
      ? 'Not set'
      : `${Number(budgetUtilization).toFixed(1)}%`}`,
    `Budget status: ${budgetStatus || 'Not set'}`,
  ];

  if (previousMonthExpenses !== undefined && previousMonthExpenses !== null) {
    lines.push(
      '',
      'PREVIOUS MONTH COMPARISON',
      `Previous month total expenses: ${formatAmount(previousMonthExpenses)}`,
      `Change vs previous month: ${expenseChange <= 0 ? '-' : '+'}${formatAmount(Math.abs(expenseChange || 0))}` +
      (expenseChangePercent !== null && expenseChangePercent !== undefined ? ` (${Number(expenseChangePercent).toFixed(1)}%)` : '')
    );
  }

  if (avgDailySpend || transactionCount || highestExpense) {
    lines.push('', 'MONTHLY INSIGHTS');
    if (avgDailySpend) lines.push(`Average daily spend: ${formatAmount(avgDailySpend)}`);
    if (transactionCount) lines.push(`Total transactions: ${transactionCount}`);
    if (highestExpense && highestExpense.amount) {
      lines.push(`Highest single purchase: ${formatAmount(highestExpense.amount)} in ${highestExpense.category || 'General'}`);
    }
  }

  if (categories.length) {
    lines.push('', 'CATEGORY BREAKDOWN');
    categories.forEach(({ category, amount }) => {
      lines.push(`${category || 'General'}: ${formatAmount(amount)}`);
    });
  }
  if (topCategories.length) {
    lines.push('', 'TOP SPENDING CATEGORIES');
    topCategories.forEach(({ category, amount }) => {
      lines.push(`${category || 'General'}: ${formatAmount(amount)}`);
    });
  }
  if (recentTransactions.length) {
    lines.push('', 'RECENT TRANSACTIONS');
    recentTransactions.forEach((item) => {
      lines.push(
        `${item.date} - ${item.type} / ${item.category || 'General'}: ${formatAmount(item.amount)}` +
        (item.description ? ` (${item.description})` : '')
      );
    });
  }
  lines.push('', `Open Expense Tracker to view your reports and interactive charts: ${getFrontendUrl()}/reports`);
  return lines.join('\n');
};

// 7. Forgot Password Email Template
const passwordResetTemplate = ({ name, resetUrl, expiresInHours = 1 }) => {
  return wrapTemplate({
    title: 'Password Reset Request',
    preheader: 'Use this secure link to reset your ExpenseTrack password.',
    content: `
      <h2 class="greeting">Hello ${escapeHtml(name)},</h2>
      <p class="paragraph">
        We received a request to reset the password for your ExpenseTrack account. Click the button below to choose a new, secure password:
      </p>

      <div style="text-align: center; margin: 28px 0;">
        <a href="${escapeHtml(resetUrl)}" class="btn">Reset Your Password →</a>
      </div>

      <div class="alert-banner alert-warning">
        ⏳ <strong>Security Notice:</strong> This reset link will expire in <strong>${expiresInHours} hour(s)</strong>. If you did not request a password reset, please ignore this email; your existing password will remain unchanged.
      </div>

      <p class="paragraph" style="font-size:13px;color:#64748b;word-break:break-all;">
        Or copy and paste this link into your web browser:<br>
        <a href="${escapeHtml(resetUrl)}" style="color:#6366f1;">${escapeHtml(resetUrl)}</a>
      </p>
    `,
  });
};

// 8. Test Notification Template
const testNotificationTemplate = ({ name, email }) => {
  return wrapTemplate({
    title: 'Test Notification Succeeded',
    preheader: 'Your ExpenseTrack email configuration is working perfectly!',
    content: `
      <h2 class="greeting">Hello ${escapeHtml(name)},</h2>
      <div class="alert-banner alert-success">
        ✓ <strong>Email Provider & Dispatch Confirmed:</strong> Your email notifications are correctly configured and ready to send transactional alerts.
      </div>

      <p class="paragraph">
        This test message verifies that your email address (<strong>${escapeHtml(email)}</strong>) is actively receiving alerts from ExpenseTrack.
      </p>

      <div class="card-highlight">
        <h4 style="margin-top:0;font-size:14px;color:#0f172a;">Active Notification Types:</h4>
        <ul style="padding-left:18px;font-size:13px;color:#475569;line-height:1.6;margin-bottom:0;">
          <li>Expense & Income logs</li>
          <li>Razorpay payment confirmations & wallet top-ups</li>
          <li>Monthly 80% and 100% budget threshold alerts</li>
          <li>Automated monthly statement summaries</li>
        </ul>
      </div>
    `,
  });
};

// 9. Large Expense Notification Template
const largeExpenseTemplate = ({
  name,
  amount,
  category,
  date,
  paymentMethod,
  description,
  threshold,
  currency = '₹',
}) => {
  const formattedDate = date ? new Date(date).toLocaleDateString('en-IN') : new Date().toLocaleDateString('en-IN');
  const appUrl = `${getFrontendUrl()}/expenses`;
  const formatAmount = (val) => `${currency}${Number(val || 0).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

  return wrapTemplate({
    title: 'High-Value Expense Notification',
    preheader: `A large expense of ${formatAmount(amount)} was recorded.`,
    content: `
      <h2 class="greeting">Hello ${escapeHtml(name)},</h2>
      <div class="alert-banner alert-warning">
        ⚡ <strong>High-Value Expense Alert:</strong> An expense exceeding your configured threshold of ${formatAmount(threshold)} was logged.
      </div>
      <div class="card-highlight" style="text-align:center;">
        <div style="font-size:13px;color:#64748b;text-transform:uppercase;letter-spacing:1px;font-weight:600;">Expense Amount</div>
        <div class="amount-badge" style="color:#ef4444;">${formatAmount(amount)}</div>
        <div style="font-size:14px;color:#0f172a;font-weight:600;margin-top:4px;">${escapeHtml(category || 'General')}</div>
      </div>
      <table style="width:100%;border-collapse:collapse;margin:20px 0;font-size:14px;">
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:10px 0;color:#64748b;">Date:</td>
          <td style="padding:10px 0;text-align:right;font-weight:600;color:#0f172a;">${escapeHtml(formattedDate)}</td>
        </tr>
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:10px 0;color:#64748b;">Payment Method:</td>
          <td style="padding:10px 0;text-align:right;font-weight:600;color:#0f172a;">${escapeHtml(paymentMethod || 'Other')}</td>
        </tr>
        ${description ? `
        <tr style="border-bottom:1px solid #f1f5f9;">
          <td style="padding:10px 0;color:#64748b;">Description:</td>
          <td style="padding:10px 0;text-align:right;font-weight:500;color:#0f172a;">${escapeHtml(description)}</td>
        </tr>` : ''}
      </table>
      <div style="text-align: center; margin: 24px 0;">
        <a href="${escapeHtml(appUrl)}" class="btn" style="background:#4f46e5;color:#ffffff;padding:12px 28px;text-decoration:none;border-radius:8px;font-weight:600;display:inline-block;">View Expense in Dashboard &rarr;</a>
      </div>
    `,
  });
};

module.exports = {
  escapeHtml,
  getFrontendUrl,
  welcomeTemplate,
  emailVerificationTemplate,
  expenseConfirmationTemplate,
  incomeConfirmationTemplate,
  paymentConfirmationTemplate,
  budgetAlertTemplate,
  monthlyReportTemplate,
  expenseReportTemplate,
  expenseReportTextTemplate,
  passwordResetTemplate,
  testNotificationTemplate,
  largeExpenseTemplate,
};
