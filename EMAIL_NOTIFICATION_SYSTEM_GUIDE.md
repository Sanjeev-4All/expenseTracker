# Advanced Email Notification & Password Reset System Guide

This guide provides complete, production-ready documentation for the **Email Notification System** and **Cryptographic Password Reset** integrated into your **Expense Tracker** application (React.js, Node.js, Express.js, MongoDB).

---

## 1. Architectural Overview & Workflow

```
┌────────────────────────────────────────────────────────────────────────┐
│                        EXPENSE TRACKER FRONTEND                        │
│  React.js (Vite)                                                       │
│  - Email Notifications Settings (/email-settings)                      │
│  - Master & Granular Toggles (Expense, Income, Payment, Budget, Report)│
│  - Monthly Budget Limit and Delivery Day / Timezone Configuration      │
│  - Send Test Ping Button with Real-time Delivery Feedback              │
│  - Forgot Password (/forgot-password) & Reset Form (/reset-password)   │
│  - Real-time Email Delivery Audit Table                                │
└──────────────────┬─────────────────────────────▲───────────────────────┘
                   │                             │
        1. API Request / Preferences      4. State Updates & Logs
                   │                             │
┌──────────────────▼─────────────────────────────┴───────────────────────┐
│                        EXPRESS & NODE.JS BACKEND                       │
│  - Rate Limiter Middleware (Registration, test, report, and reset mail)│
│  - Cryptographic Token Hashing (email verification and password reset)│
│  - Idempotency Engine (Avoids duplicate payment emails on webhooks)    │
│  - Budget Threshold Monitor (80% & 100% intelligent alert triggers)    │
│  - Per-user Monthly Scheduler (delivery day and timezone preferences) │
│  - HTML Sanitization (XSS prevention for user strings in templates)   │
└──────────────────┬─────────────────────────────▲───────────────────────┘
                   │                             │
      2. SendGrid API Dispatch           3. Provider Message-ID / status
                   │                             │
┌──────────────────▼─────────────────────────────┴───────────────────────┐
│                         SENDGRID EMAIL API                             │
│  - Official @sendgrid/mail SDK; optional SMTP/Resend fallback          │
│  - API key and sender configuration remain server-side                 │
│  - Complete Audit Trail stored in MongoDB `emaillogs` collection       │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Directory Structure of Deliverables

```
├── backend/
│   ├── .env                                    # SendGrid API key, sender and app URL
│   ├── .env.example                            # Safe template with SendGrid configuration guide
│   ├── ExpenseTracker_Email_and_Payment_APIs.postman_collection.json # Ready-to-import Postman tests
│   ├── package.json                            # Added nodemailer (^6.9.9) & node-cron (^3.0.3)
│   ├── server.js                               # Mounted /api/notifications & initialized cron
│   └── src/
│       ├── controllers/
│       │   ├── authController.js               # register (welcome email), forgotPassword, resetPassword
│       │   ├── notificationController.js       # get/update preferences, test email, history, report trigger
│       │   ├── paymentController.js            # payment confirmation email with idempotency
│       │   └── transactionController.js        # expense & income emails, budget threshold triggers
│       ├── middleware/
│       │   ├── auth.js                         # JWT authentication protection
│       │   └── rateLimiter.js                  # Sliding-window rate limiters
│       ├── models/
│       │   ├── EmailLog.js                     # Delivery audit logs, retry schedule, idempotency keys
│       │   ├── NotificationPreference.js       # Toggles, budget, delivery day and timezone
│       │   ├── Transaction.js                  # Central ledger
│       │   └── User.js                         # Password reset and email verification tokens
│       ├── routes/
│       │   ├── authRoutes.js                   # /forgot-password & /reset-password routes
│       │   └── notificationRoutes.js           # /preferences, /test, /history, /send-monthly-report
│       └── services/
│           ├── emailService.js                 # Nodemailer transporter, idempotency & dispatch logic
│           ├── emailTemplates.js               # 7 mobile-friendly, escaped HTML email templates
│           └── reportScheduler.js              # node-cron monthly reports, reports, retries and budget alerts
│
└── expense-tracker/
    └── src/
        ├── App.jsx                             # Mounted /email-settings, /forgot-password, /reset-password
        ├── components/
        │   └── Sidebar.jsx                     # Added 'Email & Alerts' navigation menu item
        ├── pages/
        │   ├── EmailSettings.jsx               # Interactive email notifications settings page
        │   ├── EmailSettings.css               # Responsive design & custom animated toggle switches
        │   ├── ForgotPassword.jsx              # Clean password reset request page
        │   ├── ResetPassword.jsx               # Token verification & password update form
        │   ├── VerifyEmail.jsx                 # Secure email verification link handler
        │   ├── Login.jsx                       # Added 'Forgot password?' link
        │   └── Settings.jsx                    # Added 'Email & Alerts' configuration shortcut card
        └── utils/
            └── notificationApi.js              # Authenticated server-backed API client
```

---

## 3. Supported Email Triggers & Templates

| Notification Type | Trigger Event | Key Contents Included |
| :--- | :--- | :--- |
| **1. Welcome Email** | New user signs up (`POST /api/auth/register`) | User name, application branding, quick start checklist, dashboard CTA button. |
| **2. Expense Confirmation** | Expense logged (`POST /api/transactions` with type `Expense`) | Amount, category, date, payment method, description, updated monthly spending total. |
| **3. Income Confirmation** | Income logged (`POST /api/transactions` with type `Income`) | Amount, source category, payment method, date, notes. |
| **4. Payment Confirmation** | Razorpay payment or wallet top-up verified | Transaction ID, Order ID, receipt number, amount in INR, payment method, updated wallet balance. **Protected with idempotency against webhook retries.** |
| **5. Budget Warning (80% & 100%)** | Spending crosses 80% or 100% of configured monthly budget | Progress bar, current spending, configured budget, remaining margin. **Alerts sent at most once per month.** |
| **6. Monthly Financial Statement** | Per-user selected day, approximately 09:00 in that user's IANA timezone | Previous month's income, expenses, remaining balance, category breakdown, top categories, budget utilization, and recent transactions. |
| **7. Requested Expense Report** | User selects a date range in Email Settings | Income, expenses, balance, categories, top spend, budget utilization, and up to 10 recent transactions. |
| **8. Email Verification** | Registration or authenticated resend request | One-time SHA-256-hashed token with a 24-hour expiry. Financial emails require a verified address. |
| **9. Password Reset** | User requests password reset (`POST /api/auth/forgot-password`) | Secure 1-hour expiration link (`/reset-password?token=...`), security notice, link fallback. |
| **10. Test Email** | User clicks "Send Test Email" in settings | Confirms the configured email provider can deliver to their verified account address. |

---

## 4. SendGrid Configuration

Configure your environment variables in `backend/.env`:

```env
# Server & Client URLs
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://localhost:27017/expense_tracker
JWT_SECRET=replace_with_a_random_secret_at_least_32_bytes
FRONTEND_URL=http://localhost:5173
REPORT_TIMEZONE=Asia/Kolkata

# Razorpay keys (required for live payments)
RAZORPAY_KEY_ID=rzp_test_replace_with_your_key_id
RAZORPAY_KEY_SECRET=replace_with_your_razorpay_key_secret
RAZORPAY_WEBHOOK_SECRET=replace_with_your_razorpay_webhook_secret

# SendGrid API (server-side only)
SENDGRID_API_KEY=SG.replace_with_your_server_side_key
EMAIL_FROM_NAME=ExpenseTrack
EMAIL_FROM_ADDRESS=notifications@your-verified-domain.com
EMAIL_REPLY_TO=support@your-verified-domain.com
EMAIL_MONTHLY_REPORT_SUBJECT=Your financial summary for {period}

# Optional SMTP fallback (only used when SendGrid is not configured)
# SMTP_HOST=smtp.gmail.com
# SMTP_PORT=587
# SMTP_SECURE=false
# SMTP_USER=your_email@gmail.com
# SMTP_PASS=your_app_password
```

1. In the SendGrid dashboard, create a restricted API key with Mail Send permissions.
2. Verify a single sender or authenticate your sending domain in SendGrid.
3. Copy the key only to the backend's secret manager or private `backend/.env`; set `SENDGRID_API_KEY`, `EMAIL_FROM_NAME`, and `EMAIL_FROM_ADDRESS`.
4. Keep `SENDGRID_API_KEY` out of Vite variables, frontend code, browser storage, and source control. Rotate the key if it is accidentally exposed.
5. Start the backend and use **Send Test Email** from Email Settings to verify delivery.

In production, use a strong unique `JWT_SECRET`, a real MongoDB URI, a verified SendGrid sender, and a secret manager. Set `RAZORPAY_WEBHOOK_SECRET` in the Razorpay dashboard; the backend rejects webhook calls without a valid signature.

Copy the sample environment file and replace every placeholder. For PowerShell:
```powershell
Copy-Item backend\.env.example backend\.env
```
Keep the backend `.env` file private and never put SMTP credentials or API keys in Vite variables, frontend code, or frontend-exposed `VITE_*` variables. `EMAIL_FROM_ADDRESS` must be verified with SendGrid. `EMAIL_FROM_NAME` controls the displayed sender name; `EMAIL_REPLY_TO` is optional, and `{period}` in `EMAIL_MONTHLY_REPORT_SUBJECT` is replaced with the report month.

Monthly reports use a personalized HTML message and a plain-text alternative with the reporting period, income, expenses, remaining balance, budget metrics, category breakdown, and recent transactions. Delivery attempts, provider responses, message IDs, failures, and retry status are recorded in MongoDB. Duplicate monthly deliveries are guarded by a unique user-and-period idempotency key.

### Optional SMTP Fallbacks

#### A. Using Gmail (Quickest for Development)
1. Go to your [Google Account](https://myaccount.google.com/) -> **Security**.
2. Turn on **2-Step Verification**.
3. Under 2-Step Verification, select **App passwords**.
4. Create a new app password named "ExpenseTrack".
5. Copy the 16-character password and set:
   ```env
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_SECURE=false
   SMTP_USER=your_gmail_address@gmail.com
   SMTP_PASS=abcd efgh ijkl mnop
   ```

#### B. Using Mailtrap (Safe Testing Sandbox)
1. Sign up free at [Mailtrap.io](https://mailtrap.io).
2. Create an Email Testing Inbox.
3. Copy the SMTP credentials provided into `backend/.env`:
   ```env
   SMTP_HOST=sandbox.smtp.mailtrap.io
   SMTP_PORT=2525
   SMTP_USER=your_mailtrap_user
   SMTP_PASS=your_mailtrap_pass
   ```

#### C. SendGrid SMTP fallback
```env
SMTP_HOST=smtp.sendgrid.net
SMTP_PORT=587
SMTP_USER=apikey
SMTP_PASS=your_sendgrid_api_key
```

The official SendGrid API SDK is preferred whenever `SENDGRID_API_KEY` is configured; SMTP is only a fallback. Real delivery is required in development and production. Missing or placeholder provider settings create a failed delivery log and return an error; there is no simulated-success mode. Retryable messages are retried with bounded exponential backoff and jitter for up to five attempts. Password reset and verification links are not automatically retried because their plaintext tokens are deliberately not stored.

Run the backend email service tests from `backend` with `npm test`.

`REPORT_TIMEZONE` is the default IANA timezone (for example `Asia/Kolkata`). Users can override it and select any delivery day from 1 through 31 in Email Settings; days 29–31 are clamped to the last calendar day in shorter months. Reports run at/after approximately 09:00 in the selected timezone. The scheduler catches up overdue periods after downtime and MongoDB's unique user/report-period index plus an atomic claim prevents concurrent duplicate delivery. Admins can inspect and retry failed monthly reports through `GET /api/notifications/admin/monthly-reports/failed` and `POST /api/notifications/admin/monthly-reports/:id/retry`. Email delivery does not require a provider webhook; Razorpay webhooks remain independently signature-verified.

---

## 5. Running the Application

### 1. Install & Run Backend
In your terminal:
```bash
cd backend
npm install
npm run dev
```
*Backend runs on `http://localhost:5000` with MongoDB.*

### 2. Run Frontend
In your second terminal:
```bash
cd expense-tracker
npm install
npm run dev
```
*Frontend runs on `http://localhost:5173`.*

---

## 6. How to Test Every Feature (Checklist)

1. **Welcome Email**:
   - Configure a SendGrid API key and verified sender, then start MongoDB/backend/frontend.
   - Register a new account -> Welcome and email-verification messages are sent. Open the verification link.
2. **Email Settings & Test Ping**:
   - Log in and navigate to **Email & Alerts** (`http://localhost:5173/email-settings`).
   - Click **Send Test Email** -> Verify the inbox and the "Recent Email Notification History" table. Missing provider credentials must show a failure, never a success.
   - Enable the master switch and individual alerts, set a delivery day/timezone, save, then reload and verify the choices persisted.
3. **Budget Alert (80% / 100%)**:
   - In **Email Notifications**, set your monthly budget to `₹1,000` and ensure "Budget Warnings" is enabled. Click **Save Preferences**.
   - Navigate to **Add Expense** and log an expense of `₹850` -> The system triggers the **80% Budget Warning** email.
   - Log another expense of `₹200` (total `₹1,050`) -> The system triggers the **100% Budget Exceeded Alert** email.
4. **Expense Confirmation**:
   - With a verified email and expense alerts enabled, add an expense and verify the confirmation and delivery log. Repeat with the toggle disabled.
5. **Income Confirmation**:
   - Log an income transaction of `₹50,000` -> Verify the Income Credit notification is sent.
6. **Payment Confirmation (Razorpay / Wallet)**:
   - Navigate to `/wallet` and top up your wallet with `₹500`.
   - Complete checkout -> Verification dispatches the Payment Confirmation email with your official receipt number.
7. **Forgot Password Flow**:
   - Log out -> On the login page, click **Forgot password?** (`/forgot-password`).
   - Enter your email and submit -> A password reset link (`/reset-password?token=...`) is generated and sent.
   - Open the link, enter a new password -> Password updates and logs you in automatically.
8. **Monthly Financial Statement**:
   - Select a monthly delivery day/timezone and enable monthly reports. On the configured day, keep the backend process running and confirm one prior-month report arrives.
   - **Send Previous Month Report Now** requests that month's report immediately; the same report period is idempotent.
9. **Custom Expense Report**:
   - Select a start/end date in Email Settings and click **Send Expense Report**. Verify the email contains totals, balance, all expense categories, top categories, budget utilization, and recent transactions.

For local testing, Mailtrap is a real SMTP server that safely captures outbound messages in its inbox. Do not use the no-credentials mode to validate delivery.

### Deployment / Scheduler

Run `backend/server.js` as an always-on Node.js service with MongoDB and SendGrid API connectivity. The in-process `node-cron` scheduler and retry worker start after MongoDB connects; a sleeping/serverless process cannot reliably run scheduled email jobs. If using serverless hosting, deploy a separate always-on worker or replace this in-process schedule with a managed scheduler that invokes a secured backend job. MongoDB's unique user/report-period index and atomic report lease guard concurrent workers. Keep worker capacity sized for each instance's preference scan.

No SQL migration is required. Mongoose adds the notification preference fields and transaction-sync idempotency index at startup. On sign-in, the frontend mirrors its existing local financial ledger to MongoDB without sending historical confirmations; new and changed entries sync under the authenticated user's account, and new expenses/income trigger their enabled notifications. Existing users have `emailVerified=false` and must request a verification link from Email Settings before receiving financial emails. Ensure the backend service has all values from `backend/.env.example` configured in its secret/environment manager. The repository's in-memory rate limiter is per process; use a shared store or gateway rate limiting when running multiple replicas.

---

## 7. Postman API Testing Instructions

A dedicated collection is included at:
`backend/ExpenseTracker_Email_and_Payment_APIs.postman_collection.json`

1. Open Postman -> Click **Import** -> Select `ExpenseTracker_Email_and_Payment_APIs.postman_collection.json`.
2. Run **1. Auth - Register** or **2. Auth - Login** to obtain a JWT token.
3. Set `{{authToken}}` in the collection variables.
4. Run **5. Notifications - Get Preferences** -> Returns user settings.
5. Run **6. Notifications - Update Preferences** -> Modifies toggles and budget limits.
6. Run **7. Notifications - Send Test Email** -> Dispatches a test ping.
7. Run **8. Notifications - Get Delivery History** -> Returns all logged emails.
8. Run **3. Auth - Forgot Password** -> Generates and dispatches reset token.

---

## 8. Troubleshooting Guide

| Issue | Cause | Solution |
| :--- | :--- | :--- |
| **"Invalid login: 535-5.7.8 Username and Password not accepted"** | Gmail 2-Step Verification requires an App Password rather than your account password. | Generate an App Password in [Google Security](https://myaccount.google.com/security) under App Passwords and use it as `SMTP_PASS`. |
| **"Connection timeout / ETIMEDOUT"** | Port 465 used with `SMTP_SECURE=false`, or local network firewall blocks port 25/587. | Set `SMTP_PORT=587` and `SMTP_SECURE=false`. Alternatively, use Mailtrap or SendGrid. |
| **"Duplicate payment emails"** | Razorpay webhooks were retried by the gateway. | The backend reserves a unique payment confirmation idempotency key in `EmailLog` before delivery. Confirm the unique sparse index has been initialized in MongoDB. |
| **"Repeated budget alert emails"** | User logged multiple expenses above budget in the same month. | The system checks `budgetAlert80SentMonth` and `budgetAlert100SentMonth` in `NotificationPreference`, restricting alerts to at most once per calendar month. |
| **"Password reset link expired"** | Token was used or more than 1 hour elapsed. | Cryptographic tokens expire after 60 minutes for security. Request a fresh reset link via `/forgot-password`. |
