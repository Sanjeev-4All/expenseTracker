import React, { useContext } from 'react';
import { Edit2, Trash2 } from 'lucide-react';
import { ExpenseContext } from '../context/expense-context';
import { formatCurrency } from '../utils/calculations';
import './ExpenseTable.css';

const ExpenseTable = ({ expenses, onEdit, onDelete }) => {
  const { accounts, currency } = useContext(ExpenseContext);

  if (expenses.length === 0) {
    return (
      <div className="empty-state card">
        <p className="text-muted">No expenses found.</p>
      </div>
    );
  }

  return (
    <div className="table-container card">
      <table className="expense-table">
        <thead>
          <tr>
            <th>Date</th>
            <th>Title</th>
            <th>Category</th>
            <th>Payment Method</th>
            <th>Account</th>
            <th className="text-right">Amount</th>
            <th className="text-right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {expenses.map((expense) => {
            const account = accounts.find((item) => item.id === expense.accountId);

            return (
              <tr key={expense.id}>
                <td>{new Date(expense.date).toLocaleDateString()}</td>
                <td className="font-medium">{expense.title}</td>
                <td>
                  <span className="category-badge">{expense.category}</span>
                </td>
                <td>{expense.paymentMethod}</td>
                <td>
                  {account ? (
                    <div className="expense-account-details">
                      <span>{account.name}</span>
                      {account.accountNumberMasked && <small>{account.accountNumberMasked}</small>}
                    </div>
                  ) : (
                    <span className="text-muted">
                      {expense.accountId ? 'Account unavailable' : '—'}
                    </span>
                  )}
                </td>
                <td className="text-right font-medium text-danger">
                  -{formatCurrency(expense.amount, currency)}
                </td>
                <td className="text-right">
                  {expense.sourceType ? (
                    <span className="text-muted">
                      {expense.sourceType === 'loan-repayment' ? 'Managed in Loans' : 'Managed in Beneficiaries'}
                    </span>
                  ) : (
                    <div className="action-buttons">
                      <button
                        className="btn-icon text-primary"
                        onClick={() => onEdit(expense)}
                        title="Edit"
                      >
                        <Edit2 size={16} />
                      </button>
                      <button
                        className="btn-icon text-danger"
                        onClick={() => onDelete(expense.id)}
                        title="Delete"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default ExpenseTable;
