import React, { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Menu, Target } from 'lucide-react';
import { api } from './api/client';
import { NAV_ITEMS, Sidebar } from './components/Sidebar';
import { ProfileModal } from './components/ProfileModal';
import Dashboard from './pages/Dashboard';
import TechnicalPrep from './pages/TechnicalPrep';
import HRPrep from './pages/HRPrep';
import MockTests from './pages/MockTests';
import AnswerEvaluator from './pages/AnswerEvaluator';
import CodingPractice from './pages/CodingPractice';
import Analytics from './pages/Analytics';
import StudyRoadmap from './pages/StudyRoadmap';

function AppLayout() {
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profile, setProfile] = useState({
    name: 'Student',
    target_role: 'Software Development Engineer',
    daily_goal: 5,
  });
  const [refreshKey, setRefreshKey] = useState(0);

  const loadProfile = useCallback(async () => {
    try {
      const p = await api.getProfile();
      setProfile(p);
    } catch {
      // Backend status banner appears inside individual pages
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const activeNav = NAV_ITEMS.find((item) => item.to === location.pathname) || NAV_ITEMS[0];

  return (
    <div className="app-shell">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        profile={profile}
        onOpenProfile={() => setProfileModalOpen(true)}
      />

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={18} />
            </button>
            <div className="topbar-title">
              <h2>{activeNav.label}</h2>
              <p>{activeNav.subtitle}</p>
            </div>
          </div>

          <div className="topbar-right">
            <span className="goal-chip">
              <Target size={13} /> Goal: {profile.daily_goal}/day
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setProfileModalOpen(true)}
            >
              {profile.name.split(' ')[0]}
            </button>
          </div>
        </header>

        <main className="page-content">
          <Routes>
            <Route path="/" element={<Dashboard refreshKey={refreshKey} />} />
            <Route path="/technical" element={<TechnicalPrep refreshKey={refreshKey} />} />
            <Route path="/hr" element={<HRPrep refreshKey={refreshKey} />} />
            <Route path="/mock-tests" element={<MockTests refreshKey={refreshKey} />} />
            <Route path="/evaluator" element={<AnswerEvaluator refreshKey={refreshKey} />} />
            <Route path="/coding" element={<CodingPractice refreshKey={refreshKey} />} />
            <Route path="/analytics" element={<Analytics refreshKey={refreshKey} />} />
            <Route path="/roadmap" element={<StudyRoadmap refreshKey={refreshKey} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>

      <ProfileModal
        isOpen={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        profile={profile}
        onUpdated={(updated) => {
          setProfile(updated);
          setRefreshKey((k) => k + 1);
        }}
        onProgressReset={() => setRefreshKey((k) => k + 1)}
      />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppLayout />
    </BrowserRouter>
  );
}
