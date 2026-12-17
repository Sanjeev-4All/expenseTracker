export const calculateTotal = (items) => {
  return items.reduce((total, item) => total + Number(item.amount), 0);
};

export const calculateBalance = (income, expenses) => {
  const totalIncome = calculateTotal(income);
  const totalExpenses = calculateTotal(expenses);
  return totalIncome - totalExpenses;
};

export const filterByMonthYear = (items, month, year) => {
  return items.filter((item) => {
    const itemDate = new Date(item.date);
    return (
      itemDate.getMonth() === month && itemDate.getFullYear() === year
    );
  });
};

export const formatCurrency = (amount, currencySymbol = '₹') => {
  // Format as Indian Rupee style if it's ₹
  if (currencySymbol === '₹') {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  }
  
  // Generic fallback
  return `${currencySymbol}${Number(amount).toLocaleString()}`;
};

export const groupByCategory = (expenses) => {
  const grouped = expenses.reduce((acc, expense) => {
    if (!acc[expense.category]) {
      acc[expense.category] = 0;
    }
    acc[expense.category] += Number(expense.amount);
    return acc;
  }, {});

  return Object.keys(grouped).map((key) => ({
    name: key,
    value: grouped[key],
  }));
};

export const groupByDate = (expenses) => {
  const grouped = expenses.reduce((acc, expense) => {
    if (!acc[expense.date]) {
      acc[expense.date] = 0;
    }
    acc[expense.date] += Number(expense.amount);
    return acc;
  }, {});

  return Object.keys(grouped)
    .sort((a, b) => new Date(a) - new Date(b))
    .map((key) => ({
      date: key,
      amount: grouped[key],
    }));
};
