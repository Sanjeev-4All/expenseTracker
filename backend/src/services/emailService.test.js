const assert = require('node:assert/strict');
const { after, afterEach, beforeEach, test } = require('node:test');
const EmailLog = require('../models/EmailLog');
const NotificationPreference = require('../models/NotificationPreference');
const nodemailer = require('nodemailer');

let transport;
const originalCreateTransport = nodemailer.createTransport;
nodemailer.createTransport = () => transport;

const emailService = require('./emailService');
const originalEmailLogMethods = {
  create: EmailLog.create,
  findOne: EmailLog.findOne,
  findOneAndUpdate: EmailLog.findOneAndUpdate,
  updateOne: EmailLog.updateOne,
};
const originalFindPreferences = NotificationPreference.findOne;
const envKeys = [
  'RESEND_API_KEY',
  'SENDGRID_API_KEY',
  'SMTP_HOST',
  'SMTP_PORT',
  'SMTP_USER',
  'SMTP_PASS',
  'SMTP_SECURE',
  'EMAIL_FROM',
  'EMAIL_FROM_NAME',
  'EMAIL_FROM_ADDRESS',
  'EMAIL_REPLY_TO',
  'EMAIL_MONTHLY_REPORT_SUBJECT',
];
const originalEnv = Object.fromEntries(envKeys.map((key) => [key, process.env[key]]));

let emailLogUpdates;
let emailLogCreates;

beforeEach(() => {
  nodemailer.createTransport = () => transport;
  emailService.setSendGridClient(null);
  process.env.RESEND_API_KEY = '';
  process.env.SENDGRID_API_KEY = '';
  process.env.SMTP_HOST = 'smtp.example.test';
  process.env.SMTP_PORT = '587';
  process.env.SMTP_USER = 'smtp-user';
  process.env.SMTP_PASS = 'smtp-password';
  process.env.SMTP_SECURE = 'false';
  process.env.EMAIL_FROM = '';
  process.env.EMAIL_FROM_NAME = 'ExpenseTrack Reports';
  process.env.EMAIL_FROM_ADDRESS = 'reports@example.test';
  process.env.EMAIL_REPLY_TO = 'support@example.test';
  process.env.EMAIL_MONTHLY_REPORT_SUBJECT = '{period} spending report';

  emailLogUpdates = [];
  emailLogCreates = [];
  EmailLog.create = async (entry) => {
    emailLogCreates.push(entry);
    return { _id: 'email-log-1', attemptCount: entry.attemptCount };
  };
  EmailLog.findOne = async () => null;
  EmailLog.findOneAndUpdate = async () => null;
  EmailLog.updateOne = async (query, update) => {
    emailLogUpdates.push({ query, update });
    return { modifiedCount: 1 };
  };
  NotificationPreference.findOne = async () => ({
    emailNotificationsEnabled: true,
    monthlyReports: true,
    save: async () => {},
  });
  transport = {
    sendMail: async () => ({
      messageId: 'provider-message-1',
      response: '250 queued',
      responseCode: 250,
    }),
  };
});

afterEach(() => {
  EmailLog.create = originalEmailLogMethods.create;
  EmailLog.findOne = originalEmailLogMethods.findOne;
  EmailLog.findOneAndUpdate = originalEmailLogMethods.findOneAndUpdate;
  EmailLog.updateOne = originalEmailLogMethods.updateOne;
  NotificationPreference.findOne = originalFindPreferences;
  for (const key of envKeys) {
    if (originalEnv[key] === undefined) delete process.env[key];
    else process.env[key] = originalEnv[key];
  }
  nodemailer.createTransport = originalCreateTransport;
});

after(() => {
  nodemailer.createTransport = originalCreateTransport;
});

test('sends a personalized monthly report with HTML and plain-text content', async () => {
  let sentMessage;
  transport.sendMail = async (message) => {
    sentMessage = message;
    return {
      messageId: 'monthly-message-42',
      response: '250 queued for delivery',
      responseCode: 250,
    };
  };

  const result = await emailService.sendMonthlyReportEmail({
    user: {
      _id: 'user-42',
      name: 'Ada <Lovelace>',
      email: 'ada@example.test',
      emailVerified: true,
    },
    periodLabel: 'September 2026',
    reportPeriod: '2026-09',
    startDate: '2026-09-01',
    endDate: '2026-09-30',
    totalIncome: 5000,
    totalExpenses: 1250,
    remainingBalance: 3750,
    categories: [{ category: 'Food', amount: 1250 }],
    topCategories: [{ category: 'Food', amount: 1250 }],
    recentTransactions: [],
    budgetLimit: 2000,
    budgetUtilization: 62.5,
    budgetStatus: 'Within budget',
  });

  assert.equal(result.success, true);
  assert.equal(sentMessage.from, '"ExpenseTrack Reports" <reports@example.test>');
  assert.equal(sentMessage.replyTo, 'support@example.test');
  assert.equal(sentMessage.subject, 'September 2026 spending report');
  assert.match(sentMessage.html, /Ada &lt;Lovelace&gt;/);
  assert.match(sentMessage.html, /September 2026/);
  assert.match(sentMessage.html, /TOTAL INCOME/i);
  assert.match(sentMessage.text, /Hello Ada <Lovelace>/);
  assert.match(sentMessage.text, /September 2026/);
  assert.match(sentMessage.text, /Total income: INR 5,000\.00/);
  assert.match(sentMessage.text, /Food: INR 1,250\.00/);
  assert.equal(emailLogCreates[0].idempotencyKey, 'monthly-report:user-42:2026-09');
  assert.equal(emailLogUpdates[0].update.$set.providerMessageId, 'monthly-message-42');
  assert.equal(emailLogUpdates[0].update.$set.providerResponse, '250 queued for delivery');
  assert.equal(emailLogUpdates[0].update.$set.providerResponseCode, 250);
});

test('sends through the official SendGrid client and records its message ID', async () => {
  process.env.SENDGRID_API_KEY = 'SG.test-key';
  let sentMessage;
  emailService.setSendGridClient({
    send: async (message) => {
      sentMessage = message;
      return [{
        statusCode: 202,
        headers: { 'x-message-id': 'sendgrid-message-1' },
      }];
    },
  });

  const result = await emailService.sendEmail({
    userId: 'user-sendgrid',
    to: 'user@example.test',
    subject: 'Test',
    html: '<p>Test</p>',
    text: 'Test',
    notificationType: 'test_notification',
  });

  assert.equal(result.success, true);
  assert.equal(result.provider, 'SendGrid');
  assert.equal(result.messageId, 'sendgrid-message-1');
  assert.deepEqual(sentMessage.from, {
    email: 'reports@example.test',
    name: 'ExpenseTrack Reports',
  });
  assert.equal(sentMessage.text, 'Test');
});

test('does not send a monthly report when the user disabled email notifications', async () => {
  NotificationPreference.findOne = async () => ({
    emailNotificationsEnabled: false,
    monthlyReports: true,
  });

  const result = await emailService.sendMonthlyReportEmail({
    user: {
      _id: 'user-disabled',
      name: 'Ada',
      email: 'ada@example.test',
      emailVerified: true,
    },
    periodLabel: 'September 2026',
    reportPeriod: '2026-09',
    startDate: '2026-09-01',
    endDate: '2026-09-30',
    totalIncome: 0,
    totalExpenses: 0,
    categories: [],
    topCategories: [],
    recentTransactions: [],
  });

  assert.equal(result.skipped, true);
  assert.equal(emailLogCreates.length, 0);
});

test('rejects an invalid recipient before creating a delivery log', async () => {
  await assert.rejects(
    emailService.sendEmail({
      to: 'not-an-email',
      subject: 'Report',
      html: '<p>Report</p>',
      text: 'Report',
      notificationType: 'monthly_report',
    }),
    /valid recipient email address is required/
  );
  assert.equal(emailLogCreates.length, 0);
});

test('records provider errors and does not retry permanent failures', async () => {
  transport.sendMail = async () => {
    throw Object.assign(new Error('recipient rejected'), {
      code: 'EMESSAGE',
      responseCode: 550,
      response: '550 recipient rejected',
    });
  };

  const result = await emailService.sendEmail({
    userId: 'user-1',
    to: 'user@example.test',
    subject: 'Report',
    html: '<p>Report</p>',
    notificationType: 'monthly_report',
    idempotencyKey: 'monthly-report:user-1:2026-09',
  });

  assert.equal(result.success, false);
  const failedLog = emailLogUpdates[0].update.$set;
  assert.equal(failedLog.status, 'Failed');
  assert.equal(failedLog.errorDetails, 'EMESSAGE');
  assert.equal(failedLog.providerResponse, '550 recipient rejected');
  assert.equal(failedLog.providerResponseCode, 550);
  assert.equal(failedLog.nextRetryAt, null);
});

test('allows a manual recovery attempt for a terminal failed delivery', async () => {
  EmailLog.create = async () => {
    throw Object.assign(new Error('duplicate idempotency key'), { code: 11000 });
  };
  EmailLog.findOne = async () => ({
    _id: 'email-log-terminal',
    status: 'Failed',
    attemptCount: 5,
    errorDetails: 'EMESSAGE',
    nextRetryAt: null,
  });
  EmailLog.findOneAndUpdate = async (query, update) => {
    emailLogUpdates.push({ query, update });
    return { _id: 'email-log-terminal', attemptCount: 6 };
  };

  const result = await emailService.sendEmail({
    userId: 'user-1',
    to: 'user@example.test',
    subject: 'Report',
    html: '<p>Report</p>',
    notificationType: 'monthly_report',
    idempotencyKey: 'monthly-report:user-1:2026-09',
    allowManualRetry: true,
  });

  assert.equal(result.success, true);
  assert.ok(emailLogUpdates.some(({ update }) => update.$inc?.attemptCount === 1));
});

test('schedules a retry for temporary provider failures', async () => {
  transport.sendMail = async () => {
    throw Object.assign(new Error('temporary provider failure'), {
      code: 'ETEMPFAIL',
      responseCode: 421,
      response: '421 service temporarily unavailable',
    });
  };

  await emailService.sendEmail({
    userId: 'user-1',
    to: 'user@example.test',
    subject: 'Report',
    html: '<p>Report</p>',
    notificationType: 'monthly_report',
    idempotencyKey: 'monthly-report:user-1:2026-09',
  });

  const retryAt = emailLogUpdates[0].update.$set.nextRetryAt;
  assert.ok(retryAt instanceof Date);
  assert.ok(retryAt.getTime() > Date.now());
});

test('schedules bounded retries for SendGrid rate limits', async () => {
  emailService.setSendGridClient({
    send: async () => {
      throw Object.assign(new Error('rate limited'), {
        response: {
          statusCode: 429,
          body: { errors: [{ message: 'Too many requests' }] },
        },
      });
    },
  });

  const result = await emailService.sendEmail({
    userId: 'user-1',
    to: 'user@example.test',
    subject: 'Report',
    html: '<p>Report</p>',
    notificationType: 'monthly_report',
    idempotencyKey: 'monthly-report:user-1:2026-09',
  });

  assert.equal(result.success, false);
  assert.ok(result.retryAt instanceof Date);
  assert.ok(result.retryAt.getTime() > Date.now());
  assert.equal(emailLogUpdates[0].update.$set.providerResponseCode, 429);
});

test('suppresses automatic retries when a network timeout leaves delivery uncertain', async () => {
  transport.sendMail = async () => {
    throw Object.assign(new Error('request timed out'), { code: 'ETIMEDOUT' });
  };

  const result = await emailService.sendEmail({
    userId: 'user-1',
    to: 'user@example.test',
    subject: 'Report',
    html: '<p>Report</p>',
    notificationType: 'monthly_report',
    idempotencyKey: 'monthly-report:user-1:2026-09',
  });

  assert.equal(result.success, false);
  assert.equal(result.error, 'DELIVERY_OUTCOME_UNCERTAIN');
  assert.equal(result.retryAt, null);
  assert.equal(emailLogUpdates[0].update.$set.errorDetails, 'DELIVERY_OUTCOME_UNCERTAIN');
  assert.equal(emailLogUpdates[0].update.$set.nextRetryAt, null);
});

test('skips a duplicate monthly report after finding its idempotency key', async () => {
  EmailLog.create = async () => {
    throw Object.assign(new Error('duplicate idempotency key'), { code: 11000 });
  };
  EmailLog.findOne = async () => ({
    status: 'Sent',
    sentAt: new Date(),
    attemptCount: 1,
  });
  let sendCount = 0;
  transport.sendMail = async () => {
    sendCount += 1;
    return { messageId: 'unexpected' };
  };

  const result = await emailService.sendEmail({
    userId: 'user-1',
    to: 'user@example.test',
    subject: 'Report',
    html: '<p>Report</p>',
    notificationType: 'monthly_report',
    idempotencyKey: 'monthly-report:user-1:2026-09',
  });

  assert.equal(result.skipped, true);
  assert.equal(sendCount, 0);
});
