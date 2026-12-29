import React, { useEffect, useState } from 'react';
import { RotateCcw, Save, X } from 'lucide-react';
import { api } from '../api/client';

export function ProfileModal({ isOpen, onClose, profile, onUpdated, onProgressReset }) {
  const [name, setName] = useState('');
  const [targetRole, setTargetRole] = useState('');
  const [dailyGoal, setDailyGoal] = useState(5);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen && profile) {
      setName(profile.name || 'Student');
      setTargetRole(profile.target_role || 'Software Development Engineer');
      setDailyGoal(profile.daily_goal || 5);
      setMessage('');
      setError('');
    }
  }, [isOpen, profile]);

  if (!isOpen) return null;

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const updated = await api.updateProfile({
        name: name.trim(),
        target_role: targetRole.trim(),
        daily_goal: Number(dailyGoal) || 5,
      });
      onUpdated(updated);
      setMessage('Profile saved!');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    const confirmed = window.confirm(
      'Reset all completed questions, bookmarks, mock test history, saved HR answers, and roadmap progress?'
    );
    if (!confirmed) return;
    setResetting(true);
    setError('');
    setMessage('');
    try {
      await api.resetProgress();
      setMessage('Progress reset to a clean slate.');
      onProgressReset();
    } catch (err) {
      setError(err.message);
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="card-header" style={{ marginBottom: 16 }}>
          <div>
            <h3>Student Profile & Settings</h3>
            <p>Stored locally in SQLite — no login or account required.</p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={16} />
          </button>
        </div>

        {error && <div className="notice-banner notice-error">{error}</div>}
        {message && <div className="notice-banner notice-success">{message}</div>}

        <form onSubmit={handleSave}>
          <div className="form-field">
            <label htmlFor="profile-name">Display Name</label>
            <input
              id="profile-name"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              required
            />
          </div>
          <div className="form-field">
            <label htmlFor="profile-role">Target Role</label>
            <input
              id="profile-role"
              className="input"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              maxLength={80}
              required
            />
          </div>
          <div className="form-field">
            <label htmlFor="profile-goal">Daily Preparation Goal (actions/day)</label>
            <input
              id="profile-goal"
              className="input"
              type="number"
              min={1}
              max={50}
              value={dailyGoal}
              onChange={(e) => setDailyGoal(e.target.value)}
              required
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 20, gap: 10, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-danger btn-sm" onClick={handleReset} disabled={resetting}>
              <RotateCcw size={14} /> {resetting ? 'Resetting...' : 'Reset Progress'}
            </button>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
                Close
              </button>
              <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                <Save size={14} /> {saving ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
