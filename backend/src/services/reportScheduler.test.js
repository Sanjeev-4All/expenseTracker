const assert = require('node:assert/strict');
const { afterEach, test } = require('node:test');
const Transaction = require('../models/Transaction');
const MonthlyReport = require('../models/MonthlyReport');
const { protect } = require('../middleware/auth');
const {
  buildExpenseReport,
  getDueReportPeriods,
} = require('./reportScheduler');

const originalTransactionMethods = {
  aggregate: Transaction.aggregate,
  find: Transaction.find,
  findOne: Transaction.findOne,
  countDocuments: Transaction.countDocuments,
};

afterEach(() => {
  Object.assign(Transaction, originalTransactionMethods);
});

test('monthly report generation returns actual zero totals when a user has no transactions', async () => {
  const matchedUsers = [];
  Transaction.aggregate = async (pipeline) => {
    matchedUsers.push(pipeline[0].$match.user);
    return [];
  };
  Transaction.find = () => ({
    select() { return this; },
    sort() { return this; },
    limit() { return this; },
    lean: async () => [],
  });
  Transaction.findOne = () => ({
    sort() { return this; },
    select() { return this; },
    lean: async () => null,
  });
  Transaction.countDocuments = async (query) => {
    matchedUsers.push(query.user);
    return 0;
  };

  const report = await buildExpenseReport({
    user: { _id: 'owner-user-id' },
    startDate: '2026-02-01',
    endDate: '2026-02-28',
    timeZone: 'Asia/Kolkata',
    prefs: { monthlyBudget: 1200 },
  });

  assert.equal(report.totalIncome, 0);
  assert.equal(report.totalExpenses, 0);
  assert.equal(report.savings, 0);
  assert.equal(report.savingsRate, 0);
  assert.equal(report.budgetUtilization, 0);
  assert.deepEqual(report.categories, []);
  assert.deepEqual(report.recentTransactions, []);
  assert.equal(report.transactionCount, 0);
  assert.ok(matchedUsers.every((userId) => userId === 'owner-user-id'));
});

test('monthly report calculations use transaction aggregates scoped to the report owner', async () => {
  const matchedUsers = [];
  Transaction.aggregate = async (pipeline) => {
    const match = pipeline[0].$match;
    matchedUsers.push(match.user);
    if (pipeline[1].$group._id === '$type') {
      return [
        { _id: 'Income', total: 5000 },
        { _id: 'Expense', total: 1200 },
      ];
    }
    if (pipeline[1].$group._id === '$category') {
      return [
        { _id: 'Food', amount: 800 },
        { _id: 'Transport', amount: 400 },
      ];
    }
    return [{ total: 1000 }];
  };
  Transaction.find = () => ({
    select() { return this; },
    sort() { return this; },
    limit() { return this; },
    lean: async () => [{
      type: 'Expense',
      category: 'Food',
      amount: 800,
      date: new Date('2026-09-15T12:00:00Z'),
      description: 'Groceries',
    }],
  });
  Transaction.findOne = () => ({
    sort() { return this; },
    select() { return this; },
    lean: async () => ({ category: 'Food', amount: 800, description: 'Groceries' }),
  });
  Transaction.countDocuments = async (query) => {
    matchedUsers.push(query.user);
    return 3;
  };

  const report = await buildExpenseReport({
    user: { _id: 'owner-user-id' },
    startDate: '2026-09-01',
    endDate: '2026-09-30',
    timeZone: 'Asia/Kolkata',
    prefs: { monthlyBudget: 2000 },
  });

  assert.equal(report.totalIncome, 5000);
  assert.equal(report.totalExpenses, 1200);
  assert.equal(report.savings, 3800);
  assert.equal(report.savingsRate, 76);
  assert.equal(report.previousMonthExpenses, 1000);
  assert.equal(report.expenseChange, 200);
  assert.equal(report.budgetUtilization, 60);
  assert.equal(report.transactionCount, 3);
  assert.deepEqual(report.categories, [
    { category: 'Food', amount: 800 },
    { category: 'Transport', amount: 400 },
  ]);
  assert.equal(report.recentTransactions[0].description, 'Groceries');
  assert.ok(matchedUsers.every((userId) => userId === 'owner-user-id'));
});

test('monthly delivery day 31 is clamped to the final day of shorter months', () => {
  const beforeLocalNine = getDueReportPeriods({
    createdAt: new Date('2026-03-01T12:00:00Z'),
    now: new Date('2026-04-30T03:00:00Z'),
    timeZone: 'Asia/Kolkata',
    deliveryDay: 31,
  });
  const atLocalNine = getDueReportPeriods({
    createdAt: new Date('2026-03-01T12:00:00Z'),
    now: new Date('2026-04-30T03:30:00Z'),
    timeZone: 'Asia/Kolkata',
    deliveryDay: 31,
  });

  assert.deepEqual(beforeLocalNine, []);
  assert.deepEqual(atLocalNine, ['2026-03']);
});

test('monthly reports use each recipient timezone and catch up overdue periods oldest first', () => {
  const losAngelesPeriods = getDueReportPeriods({
    createdAt: new Date('2026-03-01T12:00:00Z'),
    now: new Date('2026-04-01T16:00:00Z'),
    timeZone: 'America/Los_Angeles',
    deliveryDay: 1,
  });
  const overduePeriods = getDueReportPeriods({
    createdAt: new Date('2026-01-01T12:00:00Z'),
    now: new Date('2026-04-05T04:30:00Z'),
    timeZone: 'Asia/Kolkata',
    deliveryDay: 31,
  });

  assert.deepEqual(losAngelesPeriods, ['2026-03']);
  assert.deepEqual(overduePeriods, ['2026-01', '2026-02']);
});

test('monthly report records declare a unique user and reporting-period index', () => {
  const hasUniquePeriodIndex = MonthlyReport.schema.indexes().some(([keys, options]) =>
    keys.userId === 1 && keys.reportingPeriod === 1 && options.unique === true
  );

  assert.equal(hasUniquePeriodIndex, true);
});

test('unauthenticated requests are rejected before report data is available', async () => {
  const req = { headers: {}, query: {} };
  const res = {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
  let continued = false;

  await protect(req, res, () => { continued = true; });

  assert.equal(res.statusCode, 401);
  assert.equal(res.body.success, false);
  assert.equal(continued, false);
});
