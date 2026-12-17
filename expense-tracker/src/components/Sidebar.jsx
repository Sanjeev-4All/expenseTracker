import React from 'react';
import {
  ArrowLeftRight,
  Crown,
  HandCoins,
  Landmark,
  LayoutDashboard,
  LogOut,
  Mail,
  PieChart,
  PlusCircle,
  Receipt,
  Settings,
  ShieldCheck,
  Users,
  Wallet
} from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { AuthContext } from '../context/auth-context';
import './Sidebar.css';

const Sidebar = ({ mobileOpen, setMobileOpen }) => {
  const { currentUser, logout } = React.useContext(AuthContext);

  const isAdmin = currentUser?.role === 'Admin' || currentUser?.email?.toLowerCase().includes('admin');

  const navItems = [
    { name: 'Dashboard', path: '/', icon: <LayoutDashboard size={20} /> },
    { name: 'Wallet & Payments', path: '/wallet', icon: <Wallet size={20} className="text-primary" /> },
    { name: 'Upgrade & Plans', path: '/pricing', icon: <Crown size={20} className="text-warning" /> },
    { name: 'Accounts & Transfer', path: '/accounts', icon: <Landmark size={20} /> },
    { name: 'Transactions', path: '/transactions', icon: <ArrowLeftRight size={20} /> },
    { name: 'Loans & EMI', path: '/loans', icon: <HandCoins size={20} /> },
    { name: 'Beneficiaries', path: '/beneficiaries', icon: <Users size={20} /> },
    { name: 'Expenses', path: '/expenses', icon: <Receipt size={20} /> },
    { name: 'Add Expense', path: '/add-expense', icon: <PlusCircle size={20} /> },
    { name: 'Reports', path: '/reports', icon: <PieChart size={20} /> },
    { name: 'Email & Alerts', path: '/email-settings', icon: <Mail size={20} /> },
    ...(isAdmin ? [{ name: 'Admin Payments', path: '/admin/payments', icon: <ShieldCheck size={20} className="text-danger" /> }] : []),
    { name: 'Settings', path: '/settings', icon: <Settings size={20} /> },
  ];

  return (
    <>
      <div className={`sidebar-overlay ${mobileOpen ? 'open' : ''}`} onClick={() => setMobileOpen(false)}></div>
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <div className="logo">
            <Wallet className="logo-icon" size={28} />
            <span className="logo-text">ExpenseTrack</span>
          </div>
        </div>
        
        <nav className="sidebar-nav">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              onClick={() => setMobileOpen(false)}
            >
              <span className="nav-icon">{item.icon}</span>
              <span className="nav-text">{item.name}</span>
            </NavLink>
          ))}
        </nav>
        
        <div className="sidebar-footer">
          <div className="user-profile">
            <div className="user-avatar">
              {currentUser?.name?.charAt(0).toUpperCase() || 'U'}
            </div>
            <div className="user-info">
              <span className="user-name">{currentUser?.name || 'User'}</span>
            </div>
          </div>
          <button className="logout-btn" onClick={logout}>
            <LogOut size={20} />
            <span>Log out</span>
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
