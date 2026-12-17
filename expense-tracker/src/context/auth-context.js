import { createContext } from 'react';

export const AuthContext = createContext(null);

export const AUTH_STORAGE_KEYS = {
  CURRENT_USER: 'expenseTrack_currentUser',
  USERS: 'expenseTrack_users',
};

export const getStoredAuthUser = () => {
  try {
    const storedUser = localStorage.getItem(AUTH_STORAGE_KEYS.CURRENT_USER);
    return storedUser ? JSON.parse(storedUser) : null;
  } catch (error) {
    console.error('Failed to load user from storage', error);
    return null;
  }
};
