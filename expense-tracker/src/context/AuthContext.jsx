import { useState } from 'react';
import { AuthContext, AUTH_STORAGE_KEYS, getStoredAuthUser } from './auth-context';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(() => getStoredAuthUser());
  const loading = false;

  const login = async (email, password) => {
    // 1. Attempt backend JWT login
    try {
      const res = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });

      if (res.ok) {
        const data = await res.json();
        const userToStore = {
          id: data.user.id,
          name: data.user.name,
          email: data.user.email,
          role: data.user.role || (email.toLowerCase().includes('admin') ? 'Admin' : 'User'),
          token: data.token,
        };
        setCurrentUser(userToStore);
        localStorage.setItem(AUTH_STORAGE_KEYS.CURRENT_USER, JSON.stringify(userToStore));
        if (data.token) {
          localStorage.setItem('expenseTrack_token', data.token);
        }
        return userToStore;
      }
    } catch {
      // Backend offline or unreachable, fall back to local credentials
    }

    // 2. Fallback to local storage credentials
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        try {
          const users = JSON.parse(localStorage.getItem(AUTH_STORAGE_KEYS.USERS) || '[]');
          let user = users.find((storedUser) => storedUser.email === email && storedUser.password === password);

          // Built-in demo admin user fallback for hassle-free testing
          if (!user && email === 'admin@expensetrack.com' && password === 'admin123') {
            user = {
              id: 'admin_demo_id',
              email: 'admin@expensetrack.com',
              name: 'Admin Manager',
              role: 'Admin',
            };
          }

          if (user) {
            const role = user.role || (email.toLowerCase().includes('admin') ? 'Admin' : 'User');
            const userToStore = {
              id: user.id,
              email: user.email,
              name: user.name,
              role,
              token: `mock_jwt_token_${user.id}`,
            };
            setCurrentUser(userToStore);
            localStorage.setItem(AUTH_STORAGE_KEYS.CURRENT_USER, JSON.stringify(userToStore));
            localStorage.setItem('expenseTrack_token', userToStore.token);
            resolve(userToStore);
            return;
          }

          reject(new Error('Invalid email or password'));
        } catch {
          reject(new Error('Login failed'));
        }
      }, 300);
    });
  };

  const signup = async (name, email, password, role = 'User') => {
    // 1. Attempt backend JWT registration
    try {
      const res = await fetch(`${API_BASE_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });

      if (res.ok) {
        const data = await res.json();
        const userToStore = {
          id: data.user.id,
          name: data.user.name,
          email: data.user.email,
          role: data.user.role || (email.toLowerCase().includes('admin') ? 'Admin' : 'User'),
          token: data.token,
        };
        setCurrentUser(userToStore);
        localStorage.setItem(AUTH_STORAGE_KEYS.CURRENT_USER, JSON.stringify(userToStore));
        if (data.token) {
          localStorage.setItem('expenseTrack_token', data.token);
        }
        return userToStore;
      }
    } catch {
      // Backend offline, fallback to local storage
    }

    // 2. Fallback to local storage
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        try {
          const users = JSON.parse(localStorage.getItem(AUTH_STORAGE_KEYS.USERS) || '[]');

          if (users.some((user) => user.email === email)) {
            reject(new Error('Email already exists'));
            return;
          }

          const userRole = role || (email.toLowerCase().includes('admin') ? 'Admin' : 'User');
          const newUser = {
            id: Date.now().toString(),
            name,
            email,
            password,
            role: userRole,
          };

          users.push(newUser);
          localStorage.setItem(AUTH_STORAGE_KEYS.USERS, JSON.stringify(users));

          const userToStore = {
            id: newUser.id,
            email: newUser.email,
            name: newUser.name,
            role: newUser.role,
            token: `mock_jwt_token_${newUser.id}`,
          };
          setCurrentUser(userToStore);
          localStorage.setItem(AUTH_STORAGE_KEYS.CURRENT_USER, JSON.stringify(userToStore));
          localStorage.setItem('expenseTrack_token', userToStore.token);

          resolve(userToStore);
        } catch {
          reject(new Error('Signup failed'));
        }
      }, 300);
    });
  };

  const logout = () => {
    setCurrentUser(null);
    localStorage.removeItem(AUTH_STORAGE_KEYS.CURRENT_USER);
    localStorage.removeItem('expenseTrack_token');
  };

  return (
    <AuthContext.Provider value={{ currentUser, login, signup, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};
