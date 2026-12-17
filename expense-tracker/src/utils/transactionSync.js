const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const getBackendToken = () => {
  const token = localStorage.getItem('expenseTrack_token');
  return token && !token.startsWith('mock_jwt_token_') ? token : null;
};

const toApiTransaction = (transaction) => ({
  type: transaction.type,
  category: transaction.category || 'General',
  amount: Number(transaction.amount),
  date: transaction.date,
  paymentMethod: transaction.paymentMethod || 'Other',
  description: transaction.description || '',
  reference: transaction.reference || '',
  status: transaction.status || 'Completed',
});

const sendSyncRequest = async (path, method, body) => {
  const token = getBackendToken();
  if (!token) return { skipped: true };

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('Could not sync this transaction with the email service. Your local change was saved.');
  }

  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error('The server returned an invalid transaction sync response.');
  }
  if (!response.ok) {
    throw new Error(result.message || 'Could not sync transaction data with the email service.');
  }
  return result;
};

export const syncSavedTransactions = async (transactions) => {
  const syncable = transactions
    .filter((transaction) =>
      ['Expense', 'Income', 'Refund', 'Loan Payment', 'Beneficiary Payment', 'Wallet Debit', 'Wallet Refund']
        .includes(transaction.type) &&
      transaction.id !== undefined && transaction.id !== null
    )
    .map((transaction) => ({
      clientId: String(transaction.id),
      transaction: toApiTransaction(transaction),
    }));

  for (let index = 0; index < syncable.length; index += 50) {
    await sendSyncRequest('/transactions/sync', 'PUT', {
      transactions: syncable.slice(index, index + 50),
    });
  }
};

export const syncFinancialTransaction = (transaction, { notifyNew = false } = {}) =>
  sendSyncRequest(
    `/transactions/sync/${encodeURIComponent(String(transaction.id))}`,
    'PUT',
    { transaction: toApiTransaction(transaction), notifyNew }
  ).then((result) => {
    if (result.emailDelivery?.success === false) {
      throw new Error(result.message || 'Transaction was saved, but its email could not be delivered.');
    }
    return result;
  });

export const deleteSyncedTransaction = (clientId) =>
  sendSyncRequest(`/transactions/sync/${encodeURIComponent(String(clientId))}`, 'DELETE');
