import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Code2,
  Eye,
  EyeOff,
  Lightbulb,
  RotateCcw,
  Save,
  ShieldAlert,
} from 'lucide-react';
import { api } from '../api/client';
import { Badge, DifficultyBadge, ErrorBanner, LoadingState, ProgressBar } from '../components/UI';

export default function CodingPractice({ refreshKey }) {
  const [problems, setProblems] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [difficultyFilter, setDifficultyFilter] = useState('All');
  const [codeDraft, setCodeDraft] = useState('');
  const [showHints, setShowHints] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');

  const loadProblems = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.getCodingProblems({ difficulty: difficultyFilter });
      setProblems(data);
      if (data.length > 0) {
        const current = data.find((p) => p.id === activeId) || data[0];
        setActiveId(current.id);
        setCodeDraft(current.user_code || current.starter_code);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [difficultyFilter]);

  useEffect(() => {
    loadProblems();
  }, [loadProblems, refreshKey]);

  const activeProblem = problems.find((p) => p.id === activeId) || problems[0];

  const selectProblem = (p) => {
    setActiveId(p.id);
    setCodeDraft(p.user_code || p.starter_code);
    setShowHints(false);
    setShowSolution(false);
    setStatusMsg('');
  };

  const handleSaveDraft = async () => {
    if (!activeProblem) return;
    setSaving(true);
    setError('');
    setStatusMsg('');
    try {
      const updated = await api.saveCodingDraft(activeProblem.id, codeDraft);
      setProblems((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setStatusMsg('Code draft saved to SQLite!');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleComplete = async () => {
    if (!activeProblem) return;
    setError('');
    try {
      const updated = await api.toggleCodingComplete(activeProblem.id);
      setProblems((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <LoadingState message="Loading Python coding problems..." />;

  const completedCount = problems.filter((p) => p.is_completed).length;

  return (
    <div>
      <div className="notice-banner notice-info">
        <ShieldAlert size={18} style={{ flexShrink: 0, marginTop: 1 }} />
        <div>
          <strong>Safe MVP Sandbox:</strong> Write and save your Python drafts here, study hints, and compare with the reference solution. Arbitrary code execution on the backend is intentionally disabled for security.
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadProblems} />}

      <div className="card card-gradient" style={{ marginBottom: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14, flexWrap: 'wrap', marginBottom: 10 }}>
          <div>
            <h3 style={{ margin: 0 }}>Python Coding Practice</h3>
            <p style={{ margin: '3px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
              {problems.length} beginner-friendly interview problems with hints & reference code
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
            <select
              className="select"
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
              aria-label="Filter coding difficulty"
            >
              <option value="All">All Difficulties</option>
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
            </select>
            <Badge variant="easy">{completedCount}/{problems.length} Completed</Badge>
          </div>
        </div>
        <ProgressBar value={problems.length ? (completedCount / problems.length) * 100 : 0} variant="green" />
      </div>

      <div className="split-layout">
        <div className="side-list">
          {problems.map((p, idx) => (
            <button
              key={p.id}
              type="button"
              className={`side-item ${activeProblem?.id === p.id ? 'active' : ''}`}
              onClick={() => selectProblem(p)}
            >
              <div className="side-item-title">
                <span>{idx + 1}. {p.title}</span>
                {p.is_completed && <CheckCircle2 size={15} style={{ color: 'var(--success)', flexShrink: 0 }} />}
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <DifficultyBadge difficulty={p.difficulty} />
                <Badge variant="muted">{p.topic}</Badge>
              </div>
            </button>
          ))}
        </div>

        {activeProblem && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="card">
              <div className="card-header">
                <div>
                  <div style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
                    <DifficultyBadge difficulty={activeProblem.difficulty} />
                    <Badge variant="purple">{activeProblem.topic}</Badge>
                    <Badge variant="blue">{activeProblem.complexity}</Badge>
                  </div>
                  <h3 style={{ fontSize: 21 }}>{activeProblem.title}</h3>
                </div>
                <button
                  type="button"
                  className={`btn btn-sm ${activeProblem.is_completed ? 'btn-success' : 'btn-secondary'}`}
                  onClick={handleToggleComplete}
                >
                  <CheckCircle2 size={15} /> {activeProblem.is_completed ? 'Completed' : 'Mark Completed'}
                </button>
              </div>

              <p style={{ margin: '0 0 14px', fontSize: 14, color: '#e2e8f0', lineHeight: 1.65 }}>
                {activeProblem.description}
              </p>

              <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 16 }}>
                <strong>Constraints:</strong> {activeProblem.constraints}
              </div>

              <div style={{ display: 'grid', gap: 10, marginBottom: 16 }}>
                {activeProblem.examples.map((ex, idx) => (
                  <div key={idx} className="code-block" style={{ color: '#e2e8f0' }}>
                    <div><strong style={{ color: '#7dd3fc' }}>Example {idx + 1}:</strong></div>
                    <div>Input:  {ex.input}</div>
                    <div>Output: {ex.output}</div>
                    {ex.explanation && <div style={{ color: '#94a3b8' }}>Why:    {ex.explanation}</div>}
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowHints((v) => !v)}>
                  <Lightbulb size={14} /> {showHints ? 'Hide Hints & Approach' : 'Show Hints & Approach'}
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowSolution((v) => !v)}>
                  {showSolution ? <EyeOff size={14} /> : <Eye size={14} />}
                  {showSolution ? 'Hide Solution' : 'Reveal Python Solution'}
                </button>
              </div>

              {showHints && (
                <div style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.28)', borderRadius: 12, padding: 14, marginBottom: 12 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#fcd34d', marginBottom: 6 }}>Hints</div>
                  <ul style={{ margin: '0 0 10px', paddingLeft: 18, fontSize: 13.5, color: '#fef3c7' }}>
                    {activeProblem.hints.map((h) => <li key={h}>{h}</li>)}
                  </ul>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#fcd34d', marginBottom: 4 }}>Expected Approach</div>
                  <p style={{ margin: 0, fontSize: 13.5, color: '#fde68a' }}>{activeProblem.approach}</p>
                </div>
              )}

              {showSolution && (
                <div style={{ marginTop: 8 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#6ee7b7', marginBottom: 6 }}>
                    Reference Solution ({activeProblem.complexity})
                  </div>
                  <pre className="code-block" style={{ color: '#a7f3d0' }}>{activeProblem.solution_code}</pre>
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-header" style={{ marginBottom: 12 }}>
                <div>
                  <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Code2 size={17} style={{ color: 'var(--accent-blue)' }} /> Your Python Editor
                  </h3>
                  <p>Draft your solution and save it to continue later.</p>
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setCodeDraft(activeProblem.starter_code)}
                  >
                    <RotateCcw size={14} /> Reset
                  </button>
                  <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveDraft} disabled={saving}>
                    <Save size={14} /> {saving ? 'Saving...' : 'Save Draft'}
                  </button>
                </div>
              </div>

              {statusMsg && <div className="notice-banner notice-success">{statusMsg}</div>}

              <textarea
                className="textarea code-editor"
                value={codeDraft}
                onChange={(e) => setCodeDraft(e.target.value)}
                spellCheck={false}
                aria-label="Python code editor"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
