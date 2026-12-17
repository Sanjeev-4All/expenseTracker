import React, { useContext } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ExpenseContext } from '../context/expense-context';
import { formatCurrency, groupByCategory } from '../utils/calculations';
import './ExpenseChart.css';

const COLORS = ['#4f46e5', '#10b981', '#ef4444', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#64748b'];

const ExpenseChart = ({ expenses, type }) => {
  const { currency, theme } = useContext(ExpenseContext);
  
  const textColor = theme === 'dark' ? '#f8fafc' : '#0f172a';
  const gridColor = theme === 'dark' ? '#334155' : '#e2e8f0';

  if (!expenses || expenses.length === 0) {
    return (
      <div className="chart-container card empty">
        <p className="text-muted">No data available for charts.</p>
      </div>
    );
  }

  const renderCategoryPie = () => {
    const data = groupByCategory(expenses);
    
    return (
      <div className="chart-container card">
        <h3 className="chart-title">Expenses by Category</h3>
        <div className="chart-wrapper">
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={data}
                cx="50%"
                cy="50%"
                labelLine={false}
                outerRadius={100}
                innerRadius={60}
                fill="#8884d8"
                dataKey="value"
                paddingAngle={5}
              >
                {data.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip 
                formatter={(value) => formatCurrency(value, currency)}
                contentStyle={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-main)', borderColor: 'var(--border)' }}
              />
              <Legend verticalAlign="bottom" height={36} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  };

  const renderMonthlyBar = () => {
    // Group by month
    const monthlyData = expenses.reduce((acc, expense) => {
      const date = new Date(expense.date);
      const month = date.toLocaleString('default', { month: 'short' });
      const year = date.getFullYear();
      const key = `${month} ${year}`;
      
      if (!acc[key]) {
        acc[key] = { name: key, amount: 0 };
      }
      acc[key].amount += Number(expense.amount);
      return acc;
    }, {});
    
    const data = Object.values(monthlyData).slice(-6); // Last 6 months

    return (
      <div className="chart-container card">
        <h3 className="chart-title">Monthly Expenses</h3>
        <div className="chart-wrapper">
          <ResponsiveContainer width="100%" height={300}>
            <BarChart
              data={data}
              margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
              <XAxis dataKey="name" tick={{ fill: textColor }} axisLine={{ stroke: gridColor }} />
              <YAxis tick={{ fill: textColor }} axisLine={{ stroke: gridColor }} />
              <Tooltip 
                formatter={(value) => formatCurrency(value, currency)}
                cursor={{ fill: 'var(--bg-main)' }}
                contentStyle={{ backgroundColor: 'var(--bg-card)', color: 'var(--text-main)', borderColor: 'var(--border)', borderRadius: 'var(--radius-md)' }}
              />
              <Bar dataKey="amount" fill="var(--primary)" radius={[4, 4, 0, 0]} barSize={40} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    );
  };

  return type === 'category' ? renderCategoryPie() : renderMonthlyBar();
};

export default ExpenseChart;
