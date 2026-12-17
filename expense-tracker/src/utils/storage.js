export const STORAGE_KEYS = {
  EXPENSES: 'expenseTrack_expenses',
  INCOME: 'expenseTrack_income',
  LOANS: 'expenseTrack_loans',
  BENEFICIARIES: 'expenseTrack_beneficiaries',
  ACCOUNTS: 'expenseTrack_accounts',
  TRANSACTIONS: 'expenseTrack_transactions',
  CURRENCY: 'expenseTrack_currency',
  THEME: 'expenseTrack_theme',
};

export const getFromStorage = (key, defaultValue) => {
  try {
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : defaultValue;
  } catch (error) {
    console.error(`Error reading ${key} from localStorage`, error);
    return defaultValue;
  }
};

export const saveToStorage = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error(`Error saving ${key} to localStorage`, error);
  }
};

export const clearStorage = () => {
  try {
    Object.values(STORAGE_KEYS).forEach((key) => {
      localStorage.removeItem(key);
    });
  } catch (error) {
    console.error('Error clearing localStorage', error);
  }
};
