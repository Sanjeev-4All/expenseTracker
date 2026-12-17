import React, { useContext, useEffect, useState } from 'react';
import { Crown, Menu, Sparkles, Zap } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AuthContext } from '../context/auth-context';
import { fetchMySubscription } from '../utils/paymentApi';
import './Header.css';

const Header = ({ setMobileOpen }) => {
  const { currentUser } = useContext(AuthContext);
  const [subscription, setSubscription] = useState(null);

  useEffect(() => {
    const loadSub = async () => {
      try {
        const sub = await fetchMySubscription();
        setSubscription(sub);
      } catch (e) {
        // ignore
      }
    };
    loadSub();
  }, []);

  const isPro = subscription?.plan && subscription.plan !== 'Free' && subscription.status === 'active';
  const planName = subscription?.plan || 'Free';

  return (
    <header className="header">
      <div className="header-left">
        <button 
          className="mobile-menu-btn"
          onClick={() => setMobileOpen(true)}
        >
          <Menu size={24} />
        </button>
        <div className="greeting">
          <h1>Hello, {currentUser?.name || 'Friend'} 👋</h1>
          <p className="text-muted">Manage your expenses and track your financial activity.</p>
        </div>
      </div>

      <div className="header-right">
        {isPro ? (
          <div className="header-plan-badge badge-pro" title="Current Pro plan">
            <Crown size={15} />
            <span>{planName}</span>
          </div>
        ) : (
          <Link to="/pricing" className="header-plan-badge badge-free" title="Upgrade to Pro">
            <Zap size={14} />
            <span>Upgrade to Pro</span>
          </Link>
        )}
      </div>
    </header>
  );
};

export default Header;
