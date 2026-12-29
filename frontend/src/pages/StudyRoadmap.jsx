import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Check, Clock, Map } from 'lucide-react';
import { api } from '../api/client';
import { Badge, ErrorBanner, LoadingState, ProgressBar } from '../components/UI';

export default function StudyRoadmap({ refreshKey }) {
  const [roadmap, setRoadmap] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadRoadmap = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.getRoadmap();
      setRoadmap(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRoadmap();
  }, [loadRoadmap, refreshKey]);

  const handleToggle = async (taskId) => {
    try {
      const updated = await api.toggleRoadmapTask(taskId);
      setRoadmap((prev) => {
        if (!prev) return prev;
        const weeks = prev.weeks.map((week) => {
          const tasks = week.tasks.map((t) =>
            t.id === taskId ? { ...t, is_completed: updated.is_completed, completed_at: updated.completed_at } : t
          );
          const completed_count = tasks.filter((t) => t.is_completed).length;
          return {
            ...week,
            tasks,
            completed_count,
            progress_percent: week.total_count ? Math.round((completed_count / week.total_count) * 1000) / 10 : 0,
          };
        });
        const completed_tasks = weeks.reduce((sum, w) => sum + w.completed_count, 0);
        return {
          ...prev,
          weeks,
          completed_tasks,
          progress_percent: prev.total_tasks ? Math.round((completed_tasks / prev.total_tasks) * 1000) / 10 : 0,
        };
      });
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <LoadingState message="Loading 6-week placement roadmap..." />;
  if (error) return <ErrorBanner message={error} onRetry={loadRoadmap} />;
  if (!roadmap) return null;

  return (
    <div>
      <div className="card card-gradient" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap', marginBottom: 12 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <Map size={18} style={{ color: 'var(--accent-blue)' }} />
              <Badge variant="purple">6-Week Placement Plan</Badge>
            </div>
            <h3 style={{ margin: 0, fontSize: 20 }}>Structured Study Roadmap</h3>
            <p style={{ margin: '4px 0 0', fontSize: 13.5, color: 'var(--text-secondary)' }}>
              Check off each milestone as you move from programming fundamentals to mock interviews.
            </p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 28, fontWeight: 800, lineHeight: 1.1 }}>{roadmap.progress_percent}%</div>
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              {roadmap.completed_tasks}/{roadmap.total_tasks} tasks completed
            </div>
          </div>
        </div>
        <ProgressBar value={roadmap.progress_percent} variant={roadmap.progress_percent >= 70 ? 'green' : ''} />
      </div>

      {roadmap.weeks.map((week) => (
        <div className="roadmap-week" key={week.week}>
          <div className="roadmap-week-header">
            <div style={{ flex: 1, minWidth: 220 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4, flexWrap: 'wrap' }}>
                <Badge variant={week.progress_percent === 100 ? 'easy' : 'blue'}>Week {week.week}</Badge>
                <h3 style={{ margin: 0, fontSize: 16.5 }}>{week.week_title}</h3>
              </div>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>{week.week_focus}</p>
            </div>
            <div style={{ width: 160, textAlign: 'right' }}>
              <div style={{ fontSize: 12.5, fontWeight: 600, marginBottom: 6 }}>
                {week.completed_count}/{week.total_count} done
              </div>
              <ProgressBar value={week.progress_percent} variant={week.progress_percent === 100 ? 'green' : ''} />
            </div>
          </div>

          <div>
            {week.tasks.map((task) => (
              <div className="roadmap-task" key={task.id}>
                <button
                  type="button"
                  className={`check-btn ${task.is_completed ? 'checked' : ''}`}
                  onClick={() => handleToggle(task.id)}
                  aria-label={task.is_completed ? 'Mark incomplete' : 'Mark complete'}
                >
                  <Check size={14} strokeWidth={3} />
                </button>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontWeight: 600,
                      fontSize: 14,
                      textDecoration: task.is_completed ? 'line-through' : 'none',
                      color: task.is_completed ? 'var(--text-muted)' : 'var(--text-primary)',
                    }}
                  >
                    {task.title}
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                    {task.description}
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                  <Badge variant="muted">
                    <Clock size={11} /> {task.estimated_time}
                  </Badge>
                  <Link to={task.link_path} className="btn btn-ghost btn-sm">
                    Open <ArrowUpRight size={13} />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
