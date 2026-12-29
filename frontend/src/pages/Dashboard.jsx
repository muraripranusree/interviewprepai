import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  Award,
  BookCheck,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  Flame,
  TrendingUp,
} from 'lucide-react';
import { api } from '../api/client';
import { Badge, ErrorBanner, LoadingState, ProgressBar, StatCard } from '../components/UI';

const ACTIVITY_COLORS = {
  technical_completed: '#8b5cf6',
  mock_test: '#38bdf8',
  coding_completed: '#10b981',
  hr_saved: '#f59e0b',
  evaluation: '#ec4899',
  roadmap_completed: '#6366f1',
};

const ACTIVITY_LABELS = {
  technical_completed: 'Technical',
  mock_test: 'Mock Test',
  coding_completed: 'Coding',
  hr_saved: 'HR Answer',
  evaluation: 'Evaluator',
  roadmap_completed: 'Roadmap',
};

function CustomTooltip({ active, payload, label, suffix = '' }) {
  if (!active || !payload?.length) return null;
  return (
    <div
      style={{
        background: '#0b1228',
        border: '1px solid rgba(139,92,246,0.4)',
        borderRadius: 10,
        padding: '10px 12px',
        fontSize: 12.5,
      }}
    >
      <div style={{ fontWeight: 700, marginBottom: 4, color: '#f8fafc' }}>{label}</div>
      {payload.map((entry) => (
        <div key={entry.dataKey} style={{ color: entry.color || '#bae6fd' }}>
          {entry.name}: <strong>{entry.value}{suffix}</strong>
        </div>
      ))}
    </div>
  );
}

export default function Dashboard({ refreshKey }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getDashboard();
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard, refreshKey]);

  if (loading) return <LoadingState message="Loading your preparation dashboard..." />;
  if (error) return <ErrorBanner message={error} onRetry={loadDashboard} />;
  if (!data) return null;

  const { profile, stats, topic_performance, daily_progress, recent_activity } = data;
  const firstName = (profile?.name || 'Student').split(' ')[0];

  return (
    <div>
      <section className="hero-banner">
        <div>
          <Badge variant="purple">Target: {profile?.target_role}</Badge>
          <h2 style={{ marginTop: 10 }}>Welcome back, {firstName}</h2>
          <p>
            You&apos;re <strong>{stats.overall_progress}%</strong> through the complete placement suite with{' '}
            <strong>{stats.today_actions}</strong> actions logged today (goal: {profile?.daily_goal}/day).
          </p>
        </div>
        <div className="hero-actions">
          <Link to="/mock-tests" className="btn btn-primary">
            <ClipboardCheck size={16} /> Start Mock Test
          </Link>
          <Link to="/evaluator" className="btn btn-secondary">
            Evaluate an Answer <ArrowRight size={15} />
          </Link>
        </div>
      </section>

      <div className="grid-4">
        <StatCard
          label="Total Questions Attempted"
          value={stats.total_questions_attempted}
          sub={`${stats.tech_completed}/${stats.tech_total} tech • ${stats.coding_completed} coding`}
          icon={BookCheck}
          tone="purple"
        />
        <StatCard
          label="Mock Tests Completed"
          value={stats.mock_tests_completed}
          sub={`Overall accuracy: ${stats.accuracy_percent}%`}
          icon={ClipboardCheck}
          tone="blue"
        />
        <StatCard
          label="Average Test Score"
          value={`${stats.average_test_score}%`}
          sub={stats.mock_tests_completed > 0 ? 'Across all saved attempts' : 'Take your first mock test'}
          icon={Award}
          tone="amber"
        />
        <StatCard
          label="Overall Progress"
          value={`${stats.overall_progress}%`}
          sub={`${stats.roadmap_completed}/${stats.roadmap_total} roadmap tasks done`}
          icon={TrendingUp}
          tone="green"
        />
      </div>

      <div className="grid-charts-main">
        <div className="card">
          <div className="card-header">
            <div>
              <h3>Daily Preparation Progress</h3>
              <p>Actions completed over the last 7 days vs your daily goal</p>
            </div>
            <Badge variant="blue">
              <Flame size={12} /> {stats.today_actions} today
            </Badge>
          </div>
          <div style={{ width: '100%', height: 270 }}>
            <ResponsiveContainer>
              <AreaChart data={daily_progress} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="dailyGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.55} />
                    <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.04} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(148,163,184,0.1)" strokeDasharray="3 3" />
                <XAxis dataKey="day" stroke="#94a3b8" fontSize={12} tickLine={false} />
                <YAxis stroke="#94a3b8" fontSize={12} allowDecimals={false} tickLine={false} />
                <Tooltip content={<CustomTooltip />} />
                <Area
                  type="monotone"
                  dataKey="actions"
                  name="Actions"
                  stroke="#38bdf8"
                  strokeWidth={2.5}
                  fill="url(#dailyGrad)"
                  activeDot={{ r: 6, fill: '#8b5cf6', stroke: '#fff', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3>Module Snapshot</h3>
              <p>Quick breakdown across InterviewPrep AI</p>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                <span>Technical Questions</span>
                <strong>{stats.tech_completed}/{stats.tech_total}</strong>
              </div>
              <ProgressBar value={stats.tech_total ? (stats.tech_completed / stats.tech_total) * 100 : 0} />
            </div>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                <span>Coding Problems</span>
                <strong>{stats.coding_completed}/{stats.coding_total}</strong>
              </div>
              <ProgressBar value={stats.coding_total ? (stats.coding_completed / stats.coding_total) * 100 : 0} variant="green" />
            </div>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                <span>HR Answers Drafted</span>
                <strong>{stats.hr_answered}/{stats.hr_total}</strong>
              </div>
              <ProgressBar value={stats.hr_total ? (stats.hr_answered / stats.hr_total) * 100 : 0} variant="amber" />
            </div>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                <span>Study Roadmap</span>
                <strong>{stats.roadmap_completed}/{stats.roadmap_total}</strong>
              </div>
              <ProgressBar value={stats.roadmap_total ? (stats.roadmap_completed / stats.roadmap_total) * 100 : 0} />
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10, marginTop: 22, flexWrap: 'wrap' }}>
            <Link to="/technical" className="btn btn-secondary btn-sm" style={{ flex: 1 }}>
              <CheckCircle2 size={14} /> {stats.bookmarked_questions} Bookmarks
            </Link>
            <Link to="/coding" className="btn btn-secondary btn-sm" style={{ flex: 1 }}>
              <Code2 size={14} /> Solve Python
            </Link>
          </div>
        </div>
      </div>

      <div className="grid-charts-main">
        <div className="card">
          <div className="card-header">
            <div>
              <h3>Topic-Wise Performance</h3>
              <p>Completion percentage across all 9 technical categories</p>
            </div>
            <Link to="/analytics" className="btn btn-ghost btn-sm">
              Full Analytics <ArrowRight size={14} />
            </Link>
          </div>
          <div style={{ width: '100%', height: 280 }}>
            <ResponsiveContainer>
              <BarChart data={topic_performance} margin={{ top: 10, right: 12, left: -18, bottom: 20 }}>
                <defs>
                  <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#8b5cf6" />
                    <stop offset="100%" stopColor="#38bdf8" />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(148,163,184,0.1)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="short_name"
                  stroke="#94a3b8"
                  fontSize={11.5}
                  angle={-22}
                  textAnchor="end"
                  interval={0}
                  tickLine={false}
                />
                <YAxis stroke="#94a3b8" fontSize={12} domain={[0, 100]} tickLine={false} unit="%" />
                <Tooltip content={<CustomTooltip suffix="%" />} />
                <Bar dataKey="completion_percent" name="Completed" fill="url(#barGrad)" radius={[7, 7, 0, 0]} maxBarSize={38} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3>Recent Activity</h3>
              <p>Latest progress synced from SQLite</p>
            </div>
          </div>
          {recent_activity.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: 13.5, margin: '20px 0' }}>
              No activity recorded yet. Complete a question, solve a Python problem, or take a mock test to get started!
            </p>
          ) : (
            <div className="activity-list">
              {recent_activity.map((item) => (
                <div className="activity-item" key={item.id}>
                  <span
                    className="activity-dot"
                    style={{ background: ACTIVITY_COLORS[item.activity_type] || '#94a3b8' }}
                  />
                  <div className="activity-info">
                    <strong>{item.title}</strong>
                    <small>
                      {ACTIVITY_LABELS[item.activity_type] || 'Activity'} • {item.category} • {item.activity_date}
                    </small>
                  </div>
                  {item.score !== null && item.score !== undefined && (
                    <Badge variant={item.score >= 70 ? 'easy' : 'medium'}>{Math.round(item.score)}%</Badge>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
