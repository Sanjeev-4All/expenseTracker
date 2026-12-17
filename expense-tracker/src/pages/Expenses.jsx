import React, { useContext, useState } from 'react';
import { Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import ExpenseTable from '../components/ExpenseTable';
import { ExpenseContext } from '../context/expense-context';
import './Expenses.css';

const Expenses = () => {
  const { expenses, deleteExpense } = useContext(ExpenseContext);
  const navigate = useNavigate();
  
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  
  const categories = ['All', ...new Set(expenses.map(e => e.category))];
  
  const filteredExpenses = expenses.filter(expense => {
    const matchesSearch = expense.title.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = categoryFilter === 'All' || expense.category === categoryFilter;
    return matchesSearch && matchesCategory;
  }).sort((a, b) => new Date(b.date) - new Date(a.date));

  const handleEdit = (expense) => {
    navigate('/add-expense', { state: { editExpense: expense } });
  };

  const handleDelete = (id) => {
    if (window.confirm('Are you sure you want to delete this expense?')) {
      deleteExpense(id);
    }
  };                                                                                                                                                                                                                                                                                                               

  return (
    <div className="expenses-page animate-fade-in">
      <div className="page-header">
        <h2>Expenses</h2>
        <button className="btn btn-primary" onClick={() => navigate('/add-expense')}>
          Add Expense
        </button>
      </div>

      <div className="filters-container card">
        <div className="search-bar">
          <Search size={18} className="search-icon text-muted" />
          <input
            type="text"
            placeholder="Search expenses..."
            className="form-input search-input"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        
        <div className="filter-group">
          <select 
            className="form-select"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            {categories.map(category => (
              <option key={category} value={category}>{category}</option>
            ))}
          </select>
        </div>
      </div>

      <ExpenseTable 
        expenses={filteredExpenses} 
        onEdit={handleEdit} 
        onDelete={handleDelete} 
      />
    </div>
  );
};

export default Expenses;
