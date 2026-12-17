import React, { useContext } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ExpenseContext } from '../context/expense-context';
import ExpenseForm from '../components/ExpenseForm';
import './AddExpense.css';

const AddExpense = () => {
  const { addExpense, updateExpense } = useContext(ExpenseContext);
  const navigate = useNavigate();
  const location = useLocation();
  const initialData = location.state?.editExpense ?? null;
  const isEditing = Boolean(initialData);

  const handleSubmit = (formData) => {
    if (isEditing) {
      updateExpense(formData);
    } else {
      addExpense(formData);
    }
    navigate('/expenses');
  };

  const handleCancel = () => {
    navigate(-1);
  };

  return (
    <div className="add-expense-page animate-fade-in">
      <div className="page-header">
        <h2>{isEditing ? 'Edit Expense' : 'Add New Expense'}</h2>
      </div>

      <div className="form-container card">
        <ExpenseForm
          key={initialData?.id ?? 'new-expense'}
          initialData={initialData}
          onSubmit={handleSubmit}
          onCancel={handleCancel}
        />
      </div>
    </div>
  );
};

export default AddExpense;
