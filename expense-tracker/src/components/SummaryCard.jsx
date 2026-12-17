import React from 'react';
import './SummaryCard.css';

const SummaryCard = ({ title, amount, icon, subtitle, colorClass }) => {
  return (
    <div className="summary-card card">
      <div className="summary-content">
        <div className="summary-info">
          <p className="summary-title text-muted">{title}</p>
          <h3 className="summary-amount">{amount}</h3>
          {subtitle && <p className="summary-subtitle">{subtitle}</p>}
        </div>
        <div className={`summary-icon-wrapper ${colorClass}`}>
          {icon}
        </div>
      </div>
    </div>
  );
};

export default SummaryCard;
