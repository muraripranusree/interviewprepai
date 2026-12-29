import React, { useCallback, useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Award, CheckCircle2, Target, TrendingUp } from 'lucide-react';
import { api } from '../api/client';
import { ErrorBanner, LoadingState, ProgressBar, StatCard } from '../components/UI';

const PIE_COLORS = ['#10b981', '#f43f5e', '#475569'];

function ChartTooltip({ active, payload, label, suffix = '' }) {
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
      {label && <div style={{ fontWeight: 700, marginBottom: 4 }}>{label}</div>}
      {payload.map((entry) => (
        <div key={entry.dataKey || entry.name} style={{ color: entry.color || '#bae6fd' }}>
          {entry.name}: <strong>{entry.value}{suffix}</strong>
        </div>
      ))}
    </div>
  );
}

export default function Analytics({ refreshKey }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getAnalytics();
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics, refreshKey]);

  if (loading) return <LoadingState message="Crunching your preparation analytics..." />;
  if (error) return <ErrorBanner message={error} onRetry={loadAnalytics} />;
  if (!data) return null;

  const { summary, module_progress, category_performance, difficulty_breakdown, test_scores_trend, weekly_activity } = data;

  const accuracyPie = [
    { name: 'Correct', value: summary.total_correct },
    { name: 'Wrong', value: summary.total_wrong },
    { name: 'Unanswered', value: summary.total_unanswered },
  ].filter((d) => d.value > 0);

  return (
    <div>
      <div className="grid-4">
        <StatCard
          label="Questions Completed"
          value={`${summary.questions_completed}/${summary.questions_total}`}
          sub={`+${summary.coding_completed} coding problems solved`}
          icon={CheckCircle2}
          tone="purple"
        />
        <StatCard
          label="Mock Test Accuracy"
          value={`${summary.accuracy_percent}%`}
          sub={`${summary.total_correct} correct across ${summary.mock_tests_taken} test(s)`}
          icon={Target}
          tone="blue"
        />
        <StatCard
          label="Overall Preparation"
          value={`${summary.overall_progress}%`}
          sub="Across tech, coding, HR & roadmap"
          icon={TrendingUp}
          tone="green"
        />
        <StatCard
          label="Avg Evaluator Score"
          value={summary.evaluations_count ? `${summary.avg_evaluation_score}` : '—'}
          sub={`${summary.evaluations_count} answer(s) evaluated`}
          icon={Award}
          tone="amber"
        />
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <h3>Mock Test Score Trend</h3>
              <p>Score progression across completed mock assessments</p>
            </div>
          </div>
          {test_scores_trend.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: 13.5, margin: '48px 0', textAlign: 'center' }}>
              Take a mock test to unlock your score trend chart.
            </p>
          ) : (
            <div style={{ width: '100%', height: 260 }}>
              <ResponsiveContainer>
                <LineChart data={test_scores_trend} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(148,163,184,0.1)" strokeDasharray="3 3" />
                  <XAxis dataKey="attempt" stroke="#94a3b8" fontSize={12} />
                  <YAxis stroke="#94a3b8" fontSize={12} domain={[0, 100]} unit="%" />
                  <Tooltip content={<ChartTooltip suffix="%" />} />
                  <Line
                    type="monotone"
                    dataKey="score"
                    name="Score"
                    stroke="#38bdf8"
                    strokeWidth={3}
                    dot={{ r: 5, fill: '#8b5cf6', stroke: '#fff', strokeWidth: 2 }}
                    activeDot={{ r: 7 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3>Weekly Activity Breakdown</h3>
              <p>Actions logged per day grouped by module</p>
            </div>
          </div>
          <div style={{ width: '100%', height: 260 }}>
            <ResponsiveContainer>
              <BarChart data={weekly_activity} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid stroke="rgba(148,163,184,0.1)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="day" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} allowDecimals={false} />
                <Tooltip content={<ChartTooltip />} />
                <Legend wrapperStyle={{ fontSize: 12, color: '#cbd5e1' }} />
                <Bar dataKey="technical" name="Technical" stackId="a" fill="#8b5cf6" radius={[0, 0, 0, 0]} />
                <Bar dataKey="coding" name="Coding" stackId="a" fill="#10b981" />
                <Bar dataKey="mock_test" name="Mock Tests" stackId="a" fill="#38bdf8" />
                <Bar dataKey="hr" name="HR" stackId="a" fill="#f59e0b" />
                <Bar dataKey="other" name="Roadmap" stackId="a" fill="#6366f1" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid-charts-main">
        <div className="card">
          <div className="card-header">
            <div>
              <h3>Category-Wise Completion vs Quiz Accuracy</h3>
              <p>Identify strong topics and areas that need more revision</p>
            </div>
          </div>
          <div style={{ width: '100%', height: 300 }}>
            <ResponsiveContainer>
              <BarChart data={category_performance} margin={{ top: 10, right: 12, left: -16, bottom: 26 }}>
                <CartesianGrid stroke="rgba(148,163,184,0.1)" strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="short_name" stroke="#94a3b8" fontSize={11.5} angle={-22} textAnchor="end" interval={0} />
                <YAxis stroke="#94a3b8" fontSize={12} domain={[0, 100]} unit="%" />
                <Tooltip content={<ChartTooltip suffix="%" />} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="completion_percent" name="Prep Completion" fill="#8b5cf6" radius={[5, 5, 0, 0]} />
                <Bar dataKey="quiz_accuracy" name="Quiz Accuracy" fill="#38bdf8" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3>Answer Accuracy Distribution</h3>
              <p>Correct vs wrong MCQs across mock tests</p>
            </div>
          </div>
          {accuracyPie.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: 13.5, margin: '60px 0', textAlign: 'center' }}>
              No mock test answers recorded yet.
            </p>
          ) : (
            <div style={{ width: '100%', height: 260 }}>
              <ResponsiveContainer>
                <PieChart>
                  <Pie
                    data={accuracyPie}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={92}
                    paddingAngle={4}
                  >
                    {accuracyPie.map((_, idx) => (
                      <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <h3>Preparation Progress by Module</h3>
              <p>Completion snapshot across all platform sections</p>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {module_progress.map((m) => (
              <div key={m.module}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                  <span>{m.module}</span>
                  <strong>{m.completed}/{m.total} ({m.percent}%)</strong>
                </div>
                <ProgressBar value={m.percent} variant={m.percent >= 70 ? 'green' : ''} />
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3>Difficulty Breakdown</h3>
              <p>Technical question bank progress by difficulty</p>
            </div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {difficulty_breakdown.map((d) => (
              <div key={d.difficulty}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6 }}>
                  <span>{d.difficulty}</span>
                  <strong>{d.completed}/{d.total} ({d.percent}%)</strong>
                </div>
                <ProgressBar
                  value={d.percent}
                  variant={d.difficulty === 'Easy' ? 'green' : d.difficulty === 'Medium' ? 'amber' : ''}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
