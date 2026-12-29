import React from 'react';
import { AlertCircle, Inbox, RefreshCw } from 'lucide-react';

export function Badge({ children, variant = 'muted' }) {
  return <span className={`badge badge-${variant}`}>{children}</span>;
}

export function DifficultyBadge({ difficulty }) {
  const map = {
    Easy: 'easy',
    Medium: 'medium',
    Hard: 'hard',
    HR: 'purple',
  };
  return <Badge variant={map[difficulty] || 'muted'}>{difficulty}</Badge>;
}

export function ProgressBar({ value = 0, variant = '' }) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div className="progress-track" role="progressbar" aria-valuenow={clamped} aria-valuemin={0} aria-valuemax={100}>
      <div className={`progress-fill ${variant}`} style={{ width: `${clamped}%` }} />
    </div>
  );
}

export function StatCard({ label, value, sub, icon: Icon, tone = 'purple' }) {
  return (
    <div className="card card-hover stat-card">
      <div className="stat-top">
        <span className="stat-label">{label}</span>
        {Icon && (
          <div className={`stat-icon ${tone}`}>
            <Icon size={19} />
          </div>
        )}
      </div>
      <div>
        <div className="stat-value">{value}</div>
        {sub && <div className="stat-sub" style={{ marginTop: 6 }}>{sub}</div>}
      </div>
    </div>
  );
}

export function LoadingState({ message = 'Loading data from server...' }) {
  return (
    <div className="card state-box">
      <div className="spinner" />
      <span>{message}</span>
    </div>
  );
}

export function ErrorBanner({ message, onRetry }) {
  return (
    <div className="notice-banner notice-error" role="alert" style={{ alignItems: 'center', justifyContent: 'space-between' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <AlertCircle size={18} style={{ flexShrink: 0 }} />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
          <RefreshCw size={14} /> Retry
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, description, action }) {
  return (
    <div className="card state-box">
      <div className="stat-icon purple" style={{ width: 48, height: 48, borderRadius: 14 }}>
        <Icon size={22} />
      </div>
      <h3 style={{ margin: '4px 0 0', color: 'var(--text-primary)' }}>{title}</h3>
      <p style={{ margin: 0, maxWidth: 420, fontSize: 13.5 }}>{description}</p>
      {action && <div style={{ marginTop: 8 }}>{action}</div>}
    </div>
  );
}
