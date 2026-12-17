import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  demoAccount,
  sampleAccounts,
  sampleBeneficiaries,
  sampleExpenses,
  sampleIncome,
  sampleLoans,
  sampleTransactions
} from '../data/sampleData';
import { calculateBalance } from '../utils/calculations';
import { getFromStorage, saveToStorage, STORAGE_KEYS } from '../utils/storage';
import { AuthContext } from './auth-context';
import { ExpenseContext } from './expense-context';
import {
  deleteSyncedTransaction,
  syncFinancialTransaction,
  syncSavedTransactions,
} from '../utils/transactionSync';
export { ExpenseContext };

export const sanitizeBeneficiary = (beneficiary) => {
  const safeBeneficiary = { ...beneficiary };
  if (safeBeneficiary.accountNumber) {
    const cleanNum = safeBeneficiary.accountNumber.toString().replace(/\s+/g, '');
    safeBeneficiary.accountLast4 = cleanNum.slice(-4);
  }
  delete safeBeneficiary.accountNumber;
  return safeBeneficiary;
};

// Calculate EMI and interest based on standard formula:
// EMI = P × R × (1 + R)^N / ((1 + R)^N - 1)
export const calculateLoanEMI = (principal, annualRate, tenureMonths) => {
  const P = Number(principal);
  const rate = Number(annualRate);
  const N = Number(tenureMonths);

  if (!Number.isFinite(P) || P <= 0 || !Number.isFinite(N) || N <= 0 || !Number.isFinite(rate) || rate < 0) {
    return null;
  }

  const R = rate / 1200; // Monthly interest rate
  let emi = 0;

  if (R === 0) {
    emi = P / N;
  } else {
    const factor = Math.pow(1 + R, N);
    emi = (P * R * factor) / (factor - 1);
  }

  const totalPayable = emi * N;
  const totalInterest = totalPayable - P;

  return {
    emi: Math.round(emi * 100) / 100,
    totalInterest: Math.round(totalInterest * 100) / 100,
    totalPayable: Math.round(totalPayable * 100) / 100,
  };
};

// Generate EMI schedule with installment breakdown
export const generateEMISchedule = (loan) => {
  if (!loan) return [];
  const P = Number(loan.principalAmount || loan.principal || 0);
  const annualRate = Number(loan.interestRate || 0);
  const N = Number(loan.loanTenure || loan.tenureMonths || 1);
  const emi = Number(loan.emiAmount || loan.emi || 0);
  const monthlyRate = annualRate / 1200;

  let balance = P;
  let remainingPaidCredit = Number(loan.amountPaid || 0);
  const schedule = [];
  const start = new Date(loan.startDate || Date.now());
  const now = new Date();

  for (let i = 1; i <= N; i++) {
    const dueDate = new Date(start);
    dueDate.setMonth(dueDate.getMonth() + i);

    let interest = 0;
    let principal = 0;

    if (monthlyRate === 0) {
      principal = Math.min(balance, P / N);
      interest = 0;
    } else {
      interest = balance * monthlyRate;
      principal = Math.min(balance, emi - interest);
    }

    balance = Math.max(0, balance - principal);

    const installmentDue = emi;
    let paidAmount = 0;
    let status = 'Pending';

    if (remainingPaidCredit >= installmentDue) {
      paidAmount = installmentDue;
      remainingPaidCredit -= installmentDue;
      status = 'Paid';
    } else if (remainingPaidCredit > 0) {
      paidAmount = remainingPaidCredit;
      remainingPaidCredit = 0;
      status = 'Pending';
    } else {
      paidAmount = 0;
      if (dueDate.getTime() < now.getTime()) {
        status = 'Overdue';
      } else if (i === 1 || schedule[i - 2]?.status === 'Paid') {
        status = 'Upcoming';
      } else {
        status = 'Pending';
      }
    }

    schedule.push({
      number: i,
      dueDate,
      emi: Math.round(emi * 100) / 100,
      principal: Math.round(principal * 100) / 100,
      interest: Math.round(interest * 100) / 100,
      paid: Math.round(paidAmount * 100) / 100,
      remaining: Math.round(balance * 100) / 100,
      status,
    });
  }

  return schedule;
};

export const ExpenseProvider = ({ children }) => {
  const { currentUser } = useContext(AuthContext);
  const userId = currentUser ? currentUser.id : 'guest';

  const userExpensesKey = `${STORAGE_KEYS.EXPENSES}_${userId}`;
  const userIncomeKey = `${STORAGE_KEYS.INCOME}_${userId}`;
  const userLoansKey = `${STORAGE_KEYS.LOANS}_${userId}`;
  const userBeneficiariesKey = `${STORAGE_KEYS.BENEFICIARIES}_${userId}`;
  const userAccountsKey = `${STORAGE_KEYS.ACCOUNTS}_${userId}`;
  const userTransactionsKey = `${STORAGE_KEYS.TRANSACTIONS}_${userId}`;

  const getInitialData = (key, fallback) => {
    const saved = getFromStorage(key, null);
    return saved === null ? fallback : saved;
  };

  const [accounts, setAccounts] = useState(() => getInitialData(userAccountsKey, sampleAccounts));
  const [loans, setLoans] = useState(() => getInitialData(userLoansKey, sampleLoans));
  const [beneficiaries, setBeneficiaries] = useState(() => getInitialData(userBeneficiariesKey, sampleBeneficiaries));
  const [transactions, setTransactions] = useState(() => getInitialData(userTransactionsKey, sampleTransactions));
  const [expenses, setExpenses] = useState(() => getInitialData(userExpensesKey, sampleExpenses));
  const [income, setIncome] = useState(() => getInitialData(userIncomeKey, sampleIncome));
  const [currency, setCurrency] = useState(() => getFromStorage(STORAGE_KEYS.CURRENCY, '₹'));
  const [theme, setTheme] = useState(() => getFromStorage(STORAGE_KEYS.THEME, 'light'));
  const [notification, setNotification] = useState(null);
  const initialTransactions = useRef(transactions);

  // Persistence effects
  useEffect(() => saveToStorage(userAccountsKey, accounts), [accounts, userAccountsKey]);
  useEffect(() => saveToStorage(userLoansKey, loans), [loans, userLoansKey]);
  useEffect(() => saveToStorage(userBeneficiariesKey, beneficiaries), [beneficiaries, userBeneficiariesKey]);
  useEffect(() => saveToStorage(userTransactionsKey, transactions), [transactions, userTransactionsKey]);
  useEffect(() => saveToStorage(userExpensesKey, expenses), [expenses, userExpensesKey]);
  useEffect(() => saveToStorage(userIncomeKey, income), [income, userIncomeKey]);
  useEffect(() => saveToStorage(STORAGE_KEYS.CURRENCY, currency), [currency]);
  useEffect(() => {
    saveToStorage(STORAGE_KEYS.THEME, theme);
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  // Flash notification helper
  const notify = useCallback((message, type = 'success') => {
    setNotification({ message, type, id: Date.now() });
    setTimeout(() => setNotification(null), 5000);
  }, []);

  useEffect(() => {
    if (!currentUser?.token || currentUser.token.startsWith('mock_jwt_token_')) return;
    let active = true;
    syncSavedTransactions(initialTransactions.current).catch((error) => {
      if (active) notify(error.message, 'error');
    });
    return () => { active = false; };
  }, [currentUser?.token, notify, userId]);

  const syncTransaction = (transaction, options) => {
    syncFinancialTransaction(transaction, options).catch((error) => {
      notify(error.message, 'error');
    });
  };

  // --- ACCOUNTS MANAGEMENT ---
  const addAccount = (accountData) => {
    const openingBal = Number(accountData.openingBalance) || 0;
    const newAccount = {
      ...accountData,
      id: `acc-${Date.now()}`,
      openingBalance: openingBal,
      currentBalance: openingBal,
      currency: accountData.currency || currency,
      status: 'Active',
      createdAt: new Date().toISOString(),
    };

    setAccounts((current) => [newAccount, ...current]);

    // Create central transaction for opening balance if positive
    if (openingBal > 0) {
      addCentralTransaction({
        type: 'Income',
        category: 'Opening Balance',
        amount: openingBal,
        accountId: newAccount.id,
        paymentMethod: 'Bank Transfer',
        description: `Initial balance for ${newAccount.name}`,
        reference: `OB-${Date.now().toString().slice(-6)}`,
        status: 'Completed',
        date: new Date().toISOString().slice(0, 10),
      });
    }

    notify(`Account '${newAccount.name}' created successfully!`);
    return newAccount;
  };

  const updateAccount = (id, updates) => {
    setAccounts((current) => current.map((acc) => (acc.id === id ? { ...acc, ...updates } : acc)));
    notify('Account details updated.');
  };

  const deleteAccount = (id) => {
    setAccounts((current) => current.filter((acc) => acc.id !== id));
    notify('Account removed.');
  };

  // --- CENTRAL TRANSACTION MANAGEMENT ---
  const addCentralTransaction = (txnData) => {
    const txn = {
      ...txnData,
      id: txnData.id || `tx-${Date.now()}`,
      amount: Number(txnData.amount) || 0,
      date: txnData.date || new Date().toISOString().slice(0, 10),
      status: txnData.status || 'Completed',
      reference: txnData.reference || `TXN-${Date.now().toString().slice(-8)}`,
      createdAt: new Date().toISOString(),
    };

    setTransactions((current) => [txn, ...current]);
    if (['Expense', 'Income', 'Refund', 'Loan Payment', 'Beneficiary Payment', 'Wallet Debit', 'Wallet Refund']
      .includes(txn.type)) {
      syncTransaction(txn, { notifyNew: true });
    }
    return txn;
  };

  // --- MONEY TRANSFER SYSTEM ---
  const transferMoney = ({ fromAccountId, toAccountId, amount, notes, date, paymentMethod = 'Bank Transfer' }) => {
    const parsedAmount = Number(amount);
    if (!parsedAmount || parsedAmount <= 0) {
      throw new Error('Transfer amount must be greater than zero.');
    }
    if (fromAccountId === toAccountId) {
      throw new Error('Source and destination accounts must be different.');
    }

    const fromAcc = accounts.find((a) => a.id === fromAccountId);
    const toAcc = accounts.find((a) => a.id === toAccountId);

    if (!fromAcc) throw new Error('Source account not found.');
    if (!toAcc) throw new Error('Destination account not found.');

    if (fromAcc.type !== 'Credit Card' && fromAcc.currentBalance < parsedAmount) {
      throw new Error(`Insufficient funds in ${fromAcc.name}. Available: ${fromAcc.currentBalance}`);
    }

    // Update balances
    setAccounts((current) =>
      current.map((acc) => {
        if (acc.id === fromAccountId) {
          return { ...acc, currentBalance: acc.currentBalance - parsedAmount };
        }
        if (acc.id === toAccountId) {
          return { ...acc, currentBalance: acc.currentBalance + parsedAmount };
        }
        return acc;
      })
    );

    const ref = `TRF-${Date.now().toString().slice(-8)}`;

    // Record central transfer transaction
    addCentralTransaction({
      type: 'Transfer',
      category: 'Account Transfer',
      amount: parsedAmount,
      accountId: fromAccountId,
      toAccountId: toAccountId,
      paymentMethod,
      description: notes || `Transfer from ${fromAcc.name} to ${toAcc.name}`,
      reference: ref,
      status: 'Completed',
      date: date || new Date().toISOString().slice(0, 10),
    });

    notify(`Transferred ${currency}${parsedAmount} from ${fromAcc.name} to ${toAcc.name}!`);
  };

  // --- LOAN ACCOUNT MODULE ---
  const addLoan = (loanInput) => {
    const P = Number(loanInput.principalAmount || loanInput.principal);
    const rate = Number(loanInput.interestRate);
    const months = Number(loanInput.loanTenure || loanInput.tenureMonths);

    const calc = calculateLoanEMI(P, rate, months);
    if (!calc) {
      throw new Error('Please enter valid principal, interest rate, and tenure.');
    }

    const startDate = loanInput.startDate || new Date().toISOString().slice(0, 10);
    const startObj = new Date(`${startDate}T12:00:00`);
    const endObj = new Date(startObj);
    endObj.setMonth(endObj.getMonth() + months);

    const nextPaymentObj = new Date(startObj);
    nextPaymentObj.setMonth(nextPaymentObj.getMonth() + 1);

    const newLoan = {
      ...loanInput,
      id: `loan-${Date.now()}`,
      principalAmount: P,
      principal: P,
      interestRate: rate,
      loanTenure: months,
      tenureMonths: months,
      startDate,
      endDate: endObj.toISOString().slice(0, 10),
      emiAmount: calc.emi,
      emi: calc.emi,
      paymentFrequency: loanInput.paymentFrequency || 'Monthly',
      totalInterest: calc.totalInterest,
      totalPayableAmount: calc.totalPayable,
      totalPayable: calc.totalPayable,
      amountPaid: 0,
      remainingAmount: calc.totalPayable,
      nextPaymentDate: nextPaymentObj.toISOString().slice(0, 10),
      status: 'Active',
      repayments: [],
      createdAt: new Date().toISOString(),
    };

    setLoans((current) => [newLoan, ...current]);
    notify(`Loan '${newLoan.name}' added with EMI of ${currency}${calc.emi}`);
    return newLoan;
  };

  const deleteLoan = (id) => {
    setLoans((current) => current.filter((l) => l.id !== id));
    notify('Loan deleted.');
  };

  // Record a loan repayment (partial or full)
  const recordLoanRepayment = (loanId, paymentInput) => {
    const loan = loans.find((item) => item.id === loanId);
    if (!loan) throw new Error('Loan not found.');

    const amount = Number(paymentInput.amount);
    const remaining = loan.totalPayableAmount
      ? Math.max(0, loan.totalPayableAmount - loan.amountPaid)
      : Math.max(0, loan.totalPayable - loan.amountPaid);

    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error('Payment amount must be greater than zero.');
    }
    if (amount > remaining + 0.01) {
      throw new Error(`Payment cannot exceed remaining loan balance (${currency}${remaining}).`);
    }

    const accountId = paymentInput.accountId || accounts[0]?.id;
    const account = accounts.find((a) => a.id === accountId);

    if (account && account.type !== 'Credit Card' && account.currentBalance < amount) {
      throw new Error(`Insufficient funds in account '${account.name}'. Available: ${currency}${account.currentBalance}`);
    }

    // Deduct balance from source account if available
    if (account) {
      setAccounts((current) =>
        current.map((a) => (a.id === accountId ? { ...a, currentBalance: a.currentBalance - amount } : a))
      );
    }

    // Principal vs Interest amortization breakdown
    const monthlyRate = (loan.interestRate || 0) / 1200;
    const estimatedInterest = Math.min(amount, remaining * monthlyRate);
    const estimatedPrincipal = Math.max(0, amount - estimatedInterest);

    const ref = paymentInput.transactionReference || `REP-${Date.now().toString().slice(-6)}`;
    const repaymentDate = paymentInput.date || paymentInput.paymentDate || new Date().toISOString().slice(0, 10);

    const repayment = {
      id: `rep-${Date.now()}`,
      loanId,
      paymentDate: repaymentDate,
      paymentAmount: amount,
      principalPaid: Math.round(estimatedPrincipal * 100) / 100,
      interestPaid: Math.round(estimatedInterest * 100) / 100,
      paymentMethod: paymentInput.paymentMethod || 'Bank Transfer',
      transactionReference: ref,
      notes: paymentInput.notes || '',
      accountId,
    };

    setLoans((currentLoans) =>
      currentLoans.map((item) => {
        if (item.id !== loanId) return item;
        const newAmountPaid = (item.amountPaid || 0) + amount;
        const total = item.totalPayableAmount || item.totalPayable || 0;
        const newRemaining = Math.max(0, total - newAmountPaid);
        const isPaid = newRemaining <= 0.01;

        const nextDate = new Date(`${item.nextPaymentDate || repaymentDate}T12:00:00`);
        nextDate.setMonth(nextDate.getMonth() + 1);

        return {
          ...item,
          amountPaid: newAmountPaid,
          remainingAmount: newRemaining,
          status: isPaid ? 'Paid' : 'Active',
          nextPaymentDate: isPaid ? null : nextDate.toISOString().slice(0, 10),
          repayments: [repayment, ...(item.repayments || [])],
        };
      })
    );

    // Record central transaction
    addCentralTransaction({
      type: 'Loan Payment',
      category: 'Loan EMI',
      amount,
      accountId,
      loanId,
      paymentMethod: paymentInput.paymentMethod || 'Bank Transfer',
      description: `Loan payment for ${loan.name} (${loan.lenderName || loan.lender || 'Lender'})`,
      reference: ref,
      status: 'Completed',
      date: repaymentDate,
    });

    // Also add to expenses ledger for backward-compatible charts
    addExpense({
      title: `Loan payment · ${loan.name}`,
      category: 'Loan Payment',
      amount,
      date: repaymentDate,
      paymentMethod: paymentInput.paymentMethod || 'Bank Transfer',
      notes: paymentInput.notes || '',
      sourceId: repayment.id,
      sourceType: 'loan-repayment',
      accountId,
    });

    notify(
      remaining - amount <= 0.01
        ? `🎉 Loan '${loan.name}' has been paid off completely!`
        : `Repayment of ${currency}${amount} recorded successfully.`
    );

    return repayment;
  };

  const deleteRepayment = (loanId, repaymentId) => {
    setLoans((current) =>
      current.map((loan) => {
        if (loan.id !== loanId) return loan;
        const rep = (loan.repayments || []).find((r) => r.id === repaymentId);
        if (!rep) return loan;

        const newPaid = Math.max(0, (loan.amountPaid || 0) - rep.paymentAmount);
        const total = loan.totalPayableAmount || loan.totalPayable || 0;
        const newRemaining = total - newPaid;

        return {
          ...loan,
          amountPaid: newPaid,
          remainingAmount: newRemaining,
          status: newRemaining > 0 ? 'Active' : 'Paid',
          repayments: loan.repayments.filter((r) => r.id !== repaymentId),
        };
      })
    );
    notify('Repayment record deleted and loan balance recalculated.');
  };

  // --- BENEFICIARY ACCOUNT MODULE ---
  const addBeneficiary = (beneficiaryInput) => {
    const sanitized = sanitizeBeneficiary(beneficiaryInput);
    const newBeneficiary = {
      ...sanitized,
      id: `ben-${Date.now()}`,
      status: 'Active',
      category: beneficiaryInput.category || 'General',
      payments: [],
      createdAt: new Date().toISOString(),
    };

    setBeneficiaries((current) => [newBeneficiary, ...current]);
    notify(`Beneficiary '${newBeneficiary.name}' saved securely.`);
    return newBeneficiary;
  };

  const updateBeneficiary = (updatedData) => {
    const sanitized = sanitizeBeneficiary(updatedData);
    setBeneficiaries((current) =>
      current.map((item) => (item.id === updatedData.id ? { ...item, ...sanitized } : item))
    );
    notify('Beneficiary updated.');
  };

  const deleteBeneficiary = (id) => {
    setBeneficiaries((current) => current.filter((b) => b.id !== id));
    notify('Beneficiary removed.');
  };

  const payBeneficiary = (beneficiaryId, paymentInput) => {
    const beneficiary = beneficiaries.find((item) => item.id === beneficiaryId);
    if (!beneficiary) throw new Error('Beneficiary not found.');

    const amount = Number(paymentInput.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error('Payment amount must be greater than zero.');
    }

    const accountId = paymentInput.accountId || accounts[0]?.id;
    const account = accounts.find((a) => a.id === accountId);

    if (account && account.type !== 'Credit Card' && account.currentBalance < amount) {
      throw new Error(`Insufficient funds in account '${account.name}'. Available: ${currency}${account.currentBalance}`);
    }

    // Deduct from account balance
    if (account) {
      setAccounts((current) =>
        current.map((a) => (a.id === accountId ? { ...a, currentBalance: a.currentBalance - amount } : a))
      );
    }

    const ref = `BEN-${Date.now().toString().slice(-8)}`;
    const paymentDate = paymentInput.date || new Date().toISOString().slice(0, 10);

    const paymentRecord = {
      id: `bp-${Date.now()}`,
      beneficiaryId,
      amount,
      paymentDate,
      date: paymentDate,
      paymentMethod: paymentInput.paymentMethod || (beneficiary.upiId ? 'UPI' : 'Bank Transfer'),
      description: paymentInput.description || `Payment to ${beneficiary.name}`,
      referenceNumber: ref,
      category: beneficiary.category || paymentInput.category || 'Beneficiary Payment',
      status: 'Completed',
      accountId,
    };

    setBeneficiaries((current) =>
      current.map((item) =>
        item.id === beneficiaryId
          ? { ...item, payments: [paymentRecord, ...(item.payments || [])] }
          : item
      )
    );

    // Record central transaction
    addCentralTransaction({
      type: 'Beneficiary Payment',
      category: paymentRecord.category,
      amount,
      accountId,
      beneficiaryId,
      paymentMethod: paymentRecord.paymentMethod,
      description: paymentRecord.description,
      reference: ref,
      status: 'Completed',
      date: paymentDate,
    });

    // Also add to expenses
    addExpense({
      title: `Payment · ${beneficiary.name}`,
      category: paymentRecord.category,
      amount,
      date: paymentDate,
      paymentMethod: paymentRecord.paymentMethod,
      notes: paymentInput.description || '',
      sourceId: paymentRecord.id,
      sourceType: 'beneficiary-payment',
      accountId,
    });

    notify(`Payment of ${currency}${amount} to ${beneficiary.name} completed! Ref: ${ref}`);
    return paymentRecord;
  };

  // --- EXPENSES & INCOME ---
  const addExpense = (expense) => {
    const parsedAmount = Number(expense.amount) || 0;
    const accountId = expense.accountId || accounts[0]?.id;

    // Deduct from account if linked
    if (accountId) {
      setAccounts((current) =>
        current.map((acc) =>
          acc.id === accountId ? { ...acc, currentBalance: acc.currentBalance - parsedAmount } : acc
        )
      );
    }

    const newExpense = {
      ...expense,
      id: expense.id || Date.now().toString(),
      amount: parsedAmount,
      accountId,
    };

    setExpenses((current) => [newExpense, ...current]);

    // Record in central transactions if not already sourced
    if (!expense.sourceType) {
      addCentralTransaction({
        id: newExpense.id,
        type: 'Expense',
        category: expense.category || 'General',
        amount: parsedAmount,
        accountId,
        expenseId: newExpense.id,
        paymentMethod: expense.paymentMethod || 'Cash',
        description: expense.title,
        reference: `EXP-${Date.now().toString().slice(-6)}`,
        status: 'Completed',
        date: expense.date || new Date().toISOString().slice(0, 10),
      });
    }
  };

  const updateExpense = (updatedExpense) => {
    const existing = expenses.find((expense) => expense.id === updatedExpense.id);
    if (!existing || existing.sourceType) return;

    const linkedTransaction = transactions.find(
      (transaction) =>
        transaction.expenseId === updatedExpense.id ||
        (transaction.type === 'Expense' &&
          transaction.accountId === existing.accountId &&
          Number(transaction.amount) === Number(existing.amount) &&
          transaction.description === existing.title &&
          transaction.date === existing.date)
    );
    const amount = Number(updatedExpense.amount) || 0;
    const oldAccountId = existing.accountId;
    const newAccountId = updatedExpense.accountId || oldAccountId;

    setAccounts((current) =>
      current.map((account) => {
        if (account.id === oldAccountId && account.id === newAccountId) {
          return { ...account, currentBalance: account.currentBalance + existing.amount - amount };
        }
        if (account.id === oldAccountId) {
          return { ...account, currentBalance: account.currentBalance + existing.amount };
        }
        if (account.id === newAccountId) {
          return { ...account, currentBalance: account.currentBalance - amount };
        }
        return account;
      })
    );

    setExpenses((current) =>
      current.map((expense) =>
        expense.id === updatedExpense.id
          ? { ...updatedExpense, amount, accountId: newAccountId }
          : expense
      )
    );
    setTransactions((current) =>
      current.map((transaction) =>
        transaction.expenseId === updatedExpense.id || transaction === linkedTransaction
          ? {
              ...transaction,
              amount,
              accountId: newAccountId,
              category: updatedExpense.category || 'General',
              paymentMethod: updatedExpense.paymentMethod || 'Cash',
              description: updatedExpense.title,
              date: updatedExpense.date,
            }
          : transaction
      )
    );
    if (linkedTransaction) {
      syncTransaction({
        ...linkedTransaction,
        amount,
        accountId: newAccountId,
        category: updatedExpense.category || 'General',
        paymentMethod: updatedExpense.paymentMethod || 'Cash',
        description: updatedExpense.title,
        date: updatedExpense.date,
      });
    }
  };

  const deleteExpense = (id) => {
    const existing = expenses.find((expense) => expense.id === id);
    if (!existing || existing.sourceType) return;

    const linkedTransaction = transactions.find(
      (transaction) =>
        transaction.expenseId === id ||
        (transaction.type === 'Expense' &&
          transaction.accountId === existing.accountId &&
          Number(transaction.amount) === Number(existing.amount) &&
          transaction.description === existing.title &&
          transaction.date === existing.date)
    );

    if (existing.accountId) {
      setAccounts((current) =>
        current.map((account) =>
          account.id === existing.accountId
            ? { ...account, currentBalance: account.currentBalance + Number(existing.amount || 0) }
            : account
        )
      );
    }
    setExpenses((current) => current.filter((e) => e.id !== id));
    setTransactions((current) =>
      current.filter((transaction) => transaction.expenseId !== id && transaction !== linkedTransaction)
    );
    if (linkedTransaction?.id !== undefined) {
      deleteSyncedTransaction(linkedTransaction.id).catch((error) => {
        notify(error.message, 'error');
      });
    }
  };

  const addIncome = (newIncome) => {
    const parsedAmount = Number(newIncome.amount) || 0;
    const accountId = newIncome.accountId || accounts[0]?.id;

    if (accountId) {
      setAccounts((current) =>
        current.map((acc) =>
          acc.id === accountId ? { ...acc, currentBalance: acc.currentBalance + parsedAmount } : acc
        )
      );
    }

    const created = {
      ...newIncome,
      id: newIncome.id || Date.now().toString(),
      amount: parsedAmount,
    };

    setIncome((current) => [created, ...current]);

    addCentralTransaction({
      id: created.id,
      incomeId: created.id,
      type: 'Income',
      category: newIncome.category || newIncome.source || 'Income',
      amount: parsedAmount,
      accountId,
      paymentMethod: 'Bank Transfer',
      description: newIncome.title,
      reference: `INC-${Date.now().toString().slice(-6)}`,
      status: 'Completed',
      date: newIncome.date || new Date().toISOString().slice(0, 10),
    });
  };

  const deleteIncome = (id) => {
    setIncome((current) => current.filter((i) => i.id !== id));
    const linkedTransaction = transactions.find(
      (transaction) => transaction.incomeId === id ||
        (transaction.type === 'Income' && transaction.id === id)
    );
    if (linkedTransaction) {
      setTransactions((current) => current.filter((transaction) => transaction !== linkedTransaction));
      deleteSyncedTransaction(linkedTransaction.id).catch((error) => {
        notify(error.message, 'error');
      });
    }
  };

  const resetData = () => {
    if (window.confirm('Reset all demo data back to default sample records?')) {
      const syncedIds = [...new Set(
        transactions
          .filter((transaction) =>
            ['Expense', 'Income', 'Refund', 'Loan Payment', 'Beneficiary Payment', 'Wallet Debit', 'Wallet Refund']
              .includes(transaction.type)
          )
          .map((transaction) => transaction.id)
          .filter((id) => id !== undefined && id !== null)
      )];
      Promise.allSettled(syncedIds.map(deleteSyncedTransaction)).then((results) => {
        if (results.some((result) => result.status === 'rejected')) {
          notify('Local demo data was reset, but some server transaction records could not be removed.', 'error');
        }
      });
      localStorage.removeItem(userExpensesKey);
      localStorage.removeItem(userIncomeKey);
      localStorage.removeItem(userLoansKey);
      localStorage.removeItem(userBeneficiariesKey);
      localStorage.removeItem(userAccountsKey);
      localStorage.removeItem(userTransactionsKey);
      setExpenses(sampleExpenses);
      setIncome(sampleIncome);
      setLoans(sampleLoans);
      setBeneficiaries(sampleBeneficiaries);
      setAccounts(sampleAccounts);
      setTransactions(sampleTransactions);
      notify('Demo data reset to defaults.');
    }
  };

  const exportToCSV = () => {
    const headers = ['ID', 'Date', 'Type', 'Category', 'Amount', 'Payment Method', 'Reference', 'Description'];
    const escapeCSVValue = (value) => {
      const stringValue = String(value ?? '');
      return /[",\n]/.test(stringValue) ? `"${stringValue.replace(/"/g, '""')}"` : stringValue;
    };
    const csvContent = [
      headers.join(','),
      ...transactions.map((t) =>
        [t.id, t.date, t.type, t.category, t.amount, t.paymentMethod, t.reference, t.description]
          .map(escapeCSVValue)
          .join(',')
      ),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.href = url;
    link.download = 'financial_transactions_export.csv';
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Primary active bank account for quick reference
  const primaryAccount = accounts.find((a) => a.type === 'Bank Account') || accounts[0] || demoAccount;

  return (
    <ExpenseContext.Provider
      value={{
        accounts,
        loans,
        beneficiaries,
        transactions,
        expenses,
        income,
        demoAccount: primaryAccount,
        primaryAccount,
        currency,
        theme,
        notification,
        setCurrency,
        setTheme,
        // Accounts
        addAccount,
        updateAccount,
        deleteAccount,
        transferMoney,
        // Transactions
        addCentralTransaction,
        // Loans
        addLoan,
        deleteLoan,
        recordLoanRepayment,
        deleteRepayment,
        generateEMISchedule,
        // Beneficiaries
        addBeneficiary,
        updateBeneficiary,
        deleteBeneficiary,
        payBeneficiary,
        // Expenses & Income
        addExpense,
        updateExpense,
        deleteExpense,
        addIncome,
        deleteIncome,
        resetData,
        exportToCSV,
      }}
    >
      {notification && (
        <div className={`global-toast toast-${notification.type}`} role="alert">
          <span>{notification.message}</span>
        </div>
      )}
      {children}
    </ExpenseContext.Provider>
  );
};
