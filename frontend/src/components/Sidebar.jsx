import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  BrainCircuit,
  Code2,
  ClipboardCheck,
  LayoutDashboard,
  Map,
  MessageSquareText,
  Sparkles,
  UserCog,
  X,
} from 'lucide-react';

export const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, subtitle: 'Overview of your placement preparation' },
  { to: '/technical', label: 'Technical Prep', icon: BookOpen, subtitle: '81 curated interview Q&As across 9 core subjects' },
  { to: '/hr', label: 'HR Preparation', icon: MessageSquareText, subtitle: 'Draft, save, and refine behavioral interview answers' },
  { to: '/mock-tests', label: 'Mock Tests', icon: ClipboardCheck, subtitle: 'Timed MCQ assessments with detailed answer review' },
  { to: '/evaluator', label: 'Answer Evaluator', icon: BrainCircuit, subtitle: 'Rule-based keyword & structure feedback (no paid API)' },
  { to: '/coding', label: 'Coding Practice', icon: Code2, subtitle: 'Beginner-friendly Python problems, hints, and solutions' },
  { to: '/analytics', label: 'Progress Analytics', icon: BarChart3, subtitle: 'Category performance, accuracy, and weekly trends' },
  { to: '/roadmap', label: 'Study Roadmap', icon: Map, subtitle: 'Structured 6-week placement preparation plan' },
];

export function Sidebar({ isOpen, onClose, profile, onOpenProfile }) {
  const initials = (profile?.name || 'ST')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <>
      <div className={`sidebar-backdrop ${isOpen ? 'open' : ''}`} onClick={onClose} />
      <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">
            <Sparkles size={20} />
          </div>
          <div className="brand-text" style={{ flex: 1 }}>
            <h1>InterviewPrep AI</h1>
            <span>Placement Hub</span>
          </div>
          <button
            type="button"
            className="mobile-menu-btn"
            style={{ width: 32, height: 32 }}
            onClick={onClose}
            aria-label="Close navigation"
          >
            <X size={16} />
          </button>
        </div>

        <div className="sidebar-section-label">Preparation Suite</div>
        <nav className="nav-list">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              onClick={onClose}
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button type="button" className="profile-pill" onClick={onOpenProfile}>
            <div className="avatar">{initials}</div>
            <div className="profile-meta">
              <strong>{profile?.name || 'Student'}</strong>
              <small>{profile?.target_role || 'SDE Candidate'}</small>
            </div>
            <UserCog size={16} style={{ color: 'var(--text-muted)' }} />
          </button>
        </div>
      </aside>
    </>
  );
}
