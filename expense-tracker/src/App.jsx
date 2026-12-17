import React, { useContext, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthContext } from './context/auth-context';
import { ExpenseProvider } from './context/ExpenseContext';
import ProtectedRoute from './components/ProtectedRoute';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import Dashboard from './pages/Dashboard';
import Expenses from './pages/Expenses';
import AddExpense from './pages/AddExpense';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import Loans from './pages/Loans';
import Beneficiaries from './pages/Beneficiaries';
import Accounts from './pages/Accounts';
import Transactions from './pages/Transactions';
import Login from './pages/Login';
import Signup from './pages/Signup';
import Pricing from './pages/Pricing';
import PaymentSuccess from './pages/PaymentSuccess';
import PaymentFailure from './pages/PaymentFailure';
import AdminPayments from './pages/AdminPayments';
import PaymentPage from './pages/PaymentPage';
import EmailSettings from './pages/EmailSettings';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import VerifyEmail from './pages/VerifyEmail';

const AppLayout = ({ children }) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="app-container">
      <Sidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      <main className="main-content">
        <Header setMobileOpen={setMobileOpen} />
        <div className="page-content">{children}</div>
      </main>
    </div>
  );
};

const protectedRoutes = [
  { path: '/', element: <Dashboard /> },
  { path: '/wallet', element: <PaymentPage defaultTab="wallet" /> },
  { path: '/payment', element: <PaymentPage defaultTab="wallet" /> },
  { path: '/payments', element: <PaymentPage defaultTab="wallet" /> },
  { path: '/accounts', element: <Accounts /> },
  { path: '/transactions', element: <Transactions /> },
  { path: '/loans', element: <Loans /> },
  { path: '/beneficiaries', element: <Beneficiaries /> },
  { path: '/expenses', element: <Expenses /> },
  { path: '/add-expense', element: <AddExpense /> },
  { path: '/reports', element: <Reports /> },
  { path: '/settings', element: <Settings /> },
  { path: '/email-settings', element: <EmailSettings /> },
  { path: '/notifications', element: <EmailSettings /> },
  { path: '/pricing', element: <Pricing /> },
  { path: '/payment-success', element: <PaymentSuccess /> },
  { path: '/payment-failure', element: <PaymentFailure /> },
  { path: '/payment-history', element: <PaymentPage defaultTab="history" /> },
  { path: '/admin/payments', element: <AdminPayments /> },
];

function App() {
  const { currentUser, loading } = useContext(AuthContext);

  if (loading) {
    return null;
  }

  return (
    <BrowserRouter>
      <ExpenseProvider key={currentUser?.id ?? 'guest'}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/verify-email" element={<VerifyEmail />} />

          {protectedRoutes.map(({ path, element }) => (
            <Route
              key={path}
              path={path}
              element={<ProtectedRoute><AppLayout>{element}</AppLayout></ProtectedRoute>}
            />
          ))}
        </Routes>
      </ExpenseProvider>
    </BrowserRouter>
  );
}

export default App;
