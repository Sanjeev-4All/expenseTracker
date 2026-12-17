# Secure Razorpay Payment Gateway & Wallet Integration Guide

This guide provides full documentation for the **Razorpay Payment Gateway** and **Digital Wallet** integrated into the **Expense Tracker** application (React, Node.js, Express, MongoDB).

---

## 1. Architecture & Security Highlights

```
┌────────────────────────────────────────────────────────────────────────┐
│                          EXPENSE TRACKER FRONTEND                       │
│  React.js (Vite) + Tailwind / CSS Design System                         │
│  - Wallet Balance Card (Independent of Bank Accounts)                  │
│  - Add Money Modal & Preset Amount Selectors (₹100, ₹500, ₹1000, ...)  │
│  - Razorpay Checkout Popup (UPI, Cards, Net Banking)                   │
│  - Interactive Sandbox Fallback for Instant Local Testing              │
│  - Auditable Transaction Ledger & GST Invoices                         │
└──────────────────┬─────────────────────────────▲───────────────────────┘
                   │                             │
    1. POST /create-order            4. Verify Signature Response
                   │                             │
┌──────────────────▼─────────────────────────────┴───────────────────────┐
│                          EXPRESS & NODE.JS BACKEND                      │
│  - Sliding Window Rate Limiter Middleware                              │
│  - HMAC-SHA256 Cryptographic Signature Verification                    │
│  - Raw-Body Webhook Verification                                       │
│  - Idempotent Wallet Credit (Prevents Double Top-ups)                 │
│  - Admin Refund Engine with Ledger Journaling                          │
└──────────────────┬─────────────────────────────▲───────────────────────┘
                   │                             │
    2. rzp.orders.create              3. HMAC Signature & Razorpay Webhook
                   │                             │
┌──────────────────▼─────────────────────────────┴───────────────────────┐
│                      RAZORPAY PAYMENT GATEWAY / SANDBOX                 │
│  - Supported rails: UPI (GPay, PhonePe, Paytm), Cards, Net Banking     │
│  - Automatic Webhook Dispatch (payment.captured, refund.processed)     │
└────────────────────────────────────────────────────────────────────────┘
```

### Security Measures Implemented
1. **Never Trust the Client**: Amounts are strictly validated on the server. Wallet credits only occur after backend verification of the Razorpay HMAC-SHA256 signature.
2. **Secret Isolation**: Razorpay Key Secret is stored exclusively in `backend/.env` and is never exposed to the React frontend.
3. **Idempotency Protection**: Repeated payment verification requests for the same `gatewayOrderId` return the verified record without double-crediting the user's wallet.
4. **Isolated Wallet Ledger**: Adding money via the payment gateway is recorded as a **Wallet Top-up** (`type: 'Wallet Top-up'`), preventing automated inflation of personal monthly income or bank balances.
5. **Raw Body Webhook Verification**: `express.json({ verify: (req, res, buf) => req.rawBody = buf })` ensures exact byte-level HMAC signature verification for Razorpay webhooks.
6. **Rate Limiting**: Critical payment endpoints (`/api/payments/create-order` and `/api/payments/verify`) are protected by a sliding-window rate limiter (20 requests per minute).

---

## 2. Directory Structure of Deliverables

```
├── backend/
│   ├── .env                                    # Active environment configuration
│   ├── .env.example                            # Safe template environment variables
│   ├── ExpenseTracker_Payment_Gateway.postman_collection.json # Ready-to-import Postman tests
│   ├── package.json                            # Backend dependencies (razorpay, mongoose, etc.)
│   ├── server.js                               # Express app mounting payment, wallet, & admin routes
│   └── src/
│       ├── controllers/
│       │   ├── paymentController.js            # createOrder, verifyPayment, refund, webhook
│       │   └── walletController.js             # getWalletBalance, getWalletDetails, transfer
│       ├── middleware/
│       │   ├── auth.js                         # JWT authentication & role-based authorization
│       │   └── rateLimiter.js                  # Sliding-window rate limiting middleware
│       ├── models/
│       │   ├── Payment.js                      # Schema for payments (orderId, paymentId, status)
│       │   ├── Refund.js                       # Schema for refunds (audit trail & reason)
│       │   ├── Transaction.js                  # Central ledger with 'Wallet Top-up' support
│       │   ├── User.js                         # User accounts & bcrypt password hashing
│       │   └── Wallet.js                       # Digital wallet balance & currency tracking
│       ├── routes/
│       │   ├── adminPaymentRoutes.js           # Admin refund and analytics routes
│       │   ├── paymentRoutes.js                # Core payment endpoints
│       │   └── walletRoutes.js                 # Wallet balance and transfer endpoints
│       └── services/
│           └── paymentService.js               # Razorpay SDK initialization & HMAC verification
│
└── expense-tracker/
    └── src/
        ├── App.jsx                             # App routing including /wallet and /payment
        ├── components/
        │   ├── PaymentCheckout.jsx             # Razorpay popup & Sandbox checkout handler
        │   ├── PaymentReceipt.jsx              # Downloadable & printable GST tax invoice
        │   ├── PaymentStatus.jsx               # Success, Failed, Pending, and Cancelled views
        │   ├── SandboxCheckoutModal.jsx        # Interactive sandbox testing modal
        │   ├── Sidebar.jsx                     # Navigation menu with Wallet & Payments link
        │   ├── TransactionHistory.jsx          # Searchable, filterable payment history table
        │   └── Wallet.jsx                      # Reusable wallet card with balance & stats
        ├── pages/
        │   ├── AdminPayments.jsx               # Admin control room for volume & refunds
        │   ├── Dashboard.jsx                   # Main dashboard with Wallet Balance summary card
        │   ├── PaymentPage.jsx                 # Master payment & top-up page
        │   └── PaymentPage.css                 # Responsive stylesheet for payment interface
        └── utils/
            └── paymentApi.js                   # API client with fallback sandbox simulation
```

---

## 3. Environment Variables Configuration

Create or update `backend/.env`:

```env
# Server
PORT=5000
NODE_ENV=development

# MongoDB
MONGO_URI=mongodb://localhost:27017/expense_tracker

# JWT Authentication
JWT_SECRET=secret_jwt_key_expense_tracker_2026_super_secure

# Razorpay Test / Live Keys
# Generate keys at: https://dashboard.razorpay.com/#/access-keys
RAZORPAY_KEY_ID=rzp_test_your_key_id_here
RAZORPAY_KEY_SECRET=your_razorpay_key_secret_here

# Webhook Secret (Set up in Razorpay Dashboard > Settings > Webhooks)
RAZORPAY_WEBHOOK_SECRET=your_razorpay_webhook_secret_here

# Frontend Application URL
FRONTEND_URL=http://localhost:5173
```

> **Note on Sandbox Mode**: If you run the project without real Razorpay keys (using `rzp_test_mock_sandbox_key`), the built-in Sandbox Simulator automatically takes over, allowing you to simulate UPI, Card OTP, and Net Banking payments locally without errors!

---

## 4. Installation & Execution Commands

### Step 1: Start Backend
In a terminal window:
```bash
cd backend
npm install
npm run dev
```
*Backend runs on `http://localhost:5000`.*

### Step 2: Start Frontend
In a second terminal window:
```bash
cd expense-tracker
npm install
npm run dev
```
*Frontend runs on `http://localhost:5173`.*

---

## 5. API Reference & Postman Testing

Import `backend/ExpenseTracker_Payment_Gateway.postman_collection.json` into Postman or use `curl`:

### 1. Get Wallet Balance
- **Endpoint**: `GET /api/wallet/balance`
- **Headers**: `Authorization: Bearer <JWT_TOKEN>`
- **Response**:
```json
{
  "success": true,
  "balance": 5000,
  "balanceInPaise": 500000,
  "currency": "INR",
  "status": "Active",
  "totalDeposited": 5000,
  "totalSpent": 0,
  "totalRefunded": 0
}
```

### 2. Create Payment Order
- **Endpoint**: `POST /api/payments/create-order`
- **Headers**: `Authorization: Bearer <JWT_TOKEN>`, `Content-Type: application/json`
- **Body**:
```json
{
  "amount": 1000,
  "paymentType": "wallet_topup",
  "currency": "INR"
}
```
- **Response**:
```json
{
  "success": true,
  "orderId": "order_sb_1728901234_abc123",
  "amount": 1000,
  "amountInPaise": 100000,
  "currency": "INR",
  "receiptNumber": "RCPT_1728901234_123",
  "keyId": "rzp_test_your_key_id_here"
}
```

### 3. Verify Payment
- **Endpoint**: `POST /api/payments/verify`
- **Headers**: `Authorization: Bearer <JWT_TOKEN>`, `Content-Type: application/json`
- **Body**:
```json
{
  "razorpay_order_id": "order_sb_1728901234_abc123",
  "razorpay_payment_id": "pay_sb_1728901234_xyz789",
  "razorpay_signature": "sandbox_verified_sig",
  "paymentMethod": "UPI"
}
```

### 4. Process Refund (Admin)
- **Endpoint**: `POST /api/payments/refund`
- **Headers**: `Authorization: Bearer <JWT_TOKEN>`, `Content-Type: application/json`
- **Body**:
```json
{
  "paymentId": "651a2b3c4d5e6f7a8b9c0d1e",
  "reason": "Customer cancellation within 24 hours"
}
```

### 5. Webhook Notification
- **Endpoint**: `POST /api/payments/webhook`
- **Headers**: `x-razorpay-signature: <HMAC_SIGNATURE>`, `Content-Type: application/json`

---

## 6. Troubleshooting Common Issues

| Issue | Root Cause | Solution |
| :--- | :--- | :--- |
| **"HMAC Signature verification failed"** | `RAZORPAY_KEY_SECRET` in `.env` does not match the Razorpay dashboard secret. | Verify key secret at [Razorpay Access Keys](https://dashboard.razorpay.com/#/access-keys). When using sandbox simulation, the system accepts `sandbox_verified_sig`. |
| **"Webhook signature mismatch"** | `express.json()` altered the raw buffer before HMAC hashing. | The server preserves raw bytes via `verify: (req, res, buf) => { req.rawBody = buf }`. Ensure the secret matches in `backend/.env`. |
| **"Wallet balance not updating"** | User checked bank balance instead of wallet. | Wallet balances are stored in the dedicated `wallets` collection to keep bank balances accurate. Visit `/wallet` to view your wallet balance. |
| **"Duplicate payment credited"** | User refreshed verification endpoint. | The backend verifies `payment.status === 'Successful'` before incrementing balances. Repeated calls return existing records idempotently. |
| **"Order amount must be in paise"** | Razorpay requires integer currency units (paise). | `paymentService.js` automatically multiplies rupee amounts by 100 (`amountInPaise = Math.round(amount * 100)`). |
