import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  History,
  Play,
  RotateCcw,
  Send,
  XCircle,
} from 'lucide-react';
import { api } from '../api/client';
import { Badge, DifficultyBadge, ErrorBanner, LoadingState, ProgressBar } from '../components/UI';

const LETTERS = ['A', 'B', 'C', 'D'];

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function MockTests({ refreshKey }) {
  const [meta, setMeta] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Setup controls
  const [category, setCategory] = useState('All');
  const [difficulty, setDifficulty] = useState('All');
  const [count, setCount] = useState(10);

  // Active test state: 'setup' | 'active' | 'results'
  const [mode, setMode] = useState('setup');
  const [session, setSession] = useState(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [result, setResult] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const startedAtRef = useRef(0);
  const submitGuardRef = useRef(false);

  const loadMetaAndHistory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [m, h] = await Promise.all([api.getMockTestMeta(), api.getMockTestHistory()]);
      setMeta(m);
      setHistory(h);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMetaAndHistory();
  }, [loadMetaAndHistory, refreshKey]);

  const handleSubmit = useCallback(async (force = false) => {
    if (!session || submitGuardRef.current) return;
    if (!force) {
      const unanswered = session.questions.filter((q) => answers[q.id] === undefined).length;
      if (unanswered > 0) {
        const ok = window.confirm(`You have ${unanswered} unanswered question(s). Submit test anyway?`);
        if (!ok) return;
      }
    }
    submitGuardRef.current = true;
    setSubmitting(true);
    setError('');
    try {
      const elapsed = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
      const payload = {
        category: session.category,
        difficulty: session.difficulty,
        time_taken_seconds: Math.min(elapsed, session.duration_seconds),
        answers: session.questions.map((q) => ({
          question_id: q.id,
          selected_index: answers[q.id] !== undefined ? answers[q.id] : null,
        })),
      };
      const res = await api.submitMockTest(payload);
      setResult(res);
      setMode('results');
      const updatedHistory = await api.getMockTestHistory();
      setHistory(updatedHistory);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
      submitGuardRef.current = false;
    }
  }, [session, answers]);

  // Countdown timer
  useEffect(() => {
    if (mode !== 'active') return undefined;
    if (secondsLeft <= 0) {
      handleSubmit(true);
      return undefined;
    }
    const id = setInterval(() => {
      setSecondsLeft((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(id);
  }, [mode, secondsLeft, handleSubmit]);

  const startTest = async () => {
    setError('');
    try {
      const data = await api.startMockTest({ category, difficulty, count });
      setSession(data);
      setAnswers({});
      setCurrentIdx(0);
      setSecondsLeft(data.duration_seconds);
      startedAtRef.current = Date.now();
      setMode('active');
    } catch (err) {
      setError(err.message);
    }
  };

  const viewAttempt = async (attemptId) => {
    setError('');
    try {
      const detail = await api.getMockTestDetail(attemptId);
      setResult(detail);
      setMode('results');
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <LoadingState message="Loading mock test center..." />;
  if (error && !meta) return <ErrorBanner message={error} onRetry={loadMetaAndHistory} />;

  // MODE: ACTIVE TEST
  if (mode === 'active' && session) {
    const q = session.questions[currentIdx];
    const answeredCount = Object.keys(answers).length;
    const isUrgent = secondsLeft <= 60;

    return (
      <div>
        {error && <ErrorBanner message={error} />}
        <div className="card" style={{ marginBottom: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
          <div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 4 }}>
              <Badge variant="purple">{session.category}</Badge>
              <DifficultyBadge difficulty={session.difficulty} />
            </div>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              Question <strong>{currentIdx + 1}</strong> of {session.total_questions} • {answeredCount} answered
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div className={`timer-pill ${isUrgent ? 'urgent' : ''}`}>
              <Clock size={16} /> {formatTime(secondsLeft)}
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => handleSubmit(false)}
              disabled={submitting}
            >
              <Send size={14} /> {submitting ? 'Submitting...' : 'Submit Test'}
            </button>
          </div>
        </div>

        <div className="split-layout" style={{ gridTemplateColumns: '1fr 270px' }}>
          <div className="card">
            <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
              <Badge variant="blue">{q.category}</Badge>
              <DifficultyBadge difficulty={q.difficulty} />
            </div>
            <h3 style={{ margin: 0, fontSize: 19, lineHeight: 1.45 }}>{q.question}</h3>

            <div className="option-grid">
              {q.options.map((opt, idx) => {
                const selected = answers[q.id] === idx;
                return (
                  <button
                    key={opt}
                    type="button"
                    className={`option-btn ${selected ? 'selected' : ''}`}
                    onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: idx }))}
                  >
                    <span className="option-letter">{LETTERS[idx]}</span>
                    <span>{opt}</span>
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 22, paddingTop: 16, borderTop: '1px solid var(--border-subtle)' }}>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
              >
                <ArrowLeft size={16} /> Previous
              </button>
              {currentIdx < session.total_questions - 1 ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setCurrentIdx((i) => Math.min(session.total_questions - 1, i + 1))}
                >
                  Next <ArrowRight size={16} />
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-success"
                  onClick={() => handleSubmit(false)}
                  disabled={submitting}
                >
                  <CheckCircle2 size={16} /> Finish & Submit
                </button>
              )}
            </div>
          </div>

          <div className="card">
            <h4 style={{ margin: '0 0 10px', fontSize: 14 }}>Question Navigator</h4>
            <ProgressBar value={(answeredCount / session.total_questions) * 100} />
            <div style={{ fontSize: 12, color: 'var(--text-muted)', margin: '8px 0 14px' }}>
              {answeredCount}/{session.total_questions} answered
            </div>
            <div className="palette-grid">
              {session.questions.map((item, idx) => {
                const isAnswered = answers[item.id] !== undefined;
                const isCurrent = idx === currentIdx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`palette-btn ${isAnswered ? 'answered' : ''} ${isCurrent ? 'current' : ''}`}
                    onClick={() => setCurrentIdx(idx)}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ width: '100%', marginTop: 16 }}
              onClick={() => {
                if (window.confirm('Exit this test without saving?')) setMode('setup');
              }}
            >
              Cancel Test
            </button>
          </div>
        </div>
      </div>
    );
  }

  // MODE: RESULTS & ANSWER REVIEW
  if (mode === 'results' && result) {
    const scoreTone = result.score_percent >= 75 ? 'var(--success)' : result.score_percent >= 50 ? 'var(--warning)' : 'var(--danger)';

    return (
      <div>
        <div className="card card-gradient" style={{ marginBottom: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 22, flexWrap: 'wrap' }}>
              <div className="score-circle" style={{ borderColor: scoreTone }}>
                <strong>{Math.round(result.score_percent)}%</strong>
                <span>SCORE</span>
              </div>
              <div>
                <div style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
                  <Badge variant="purple">{result.category}</Badge>
                  <DifficultyBadge difficulty={result.difficulty} />
                </div>
                <h2 style={{ margin: '0 0 6px', fontSize: 24 }}>
                  {result.score_percent >= 80 ? 'Excellent Performance!' : result.score_percent >= 60 ? 'Solid Attempt!' : 'Keep Practicing!'}
                </h2>
                <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 13.5 }}>
                  Time taken: <strong>{formatTime(result.time_taken_seconds)}</strong> •{' '}
                  <span style={{ color: '#6ee7b7' }}>{result.correct_answers} Correct</span> •{' '}
                  <span style={{ color: '#fda4af' }}>{result.wrong_answers} Wrong</span> •{' '}
                  <span>{result.unanswered} Unanswered</span>
                </p>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-secondary" onClick={() => setMode('setup')}>
                <RotateCcw size={15} /> New Mock Test
              </button>
            </div>
          </div>
        </div>

        <h3 style={{ margin: '0 0 12px', fontSize: 17 }}>Detailed Answer Review</h3>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {result.review.map((item, idx) => (
            <div
              key={`${item.question_id}-${idx}`}
              className="card"
              style={{
                padding: 18,
                borderColor: item.is_correct ? 'rgba(16,185,129,0.35)' : 'rgba(244,63,94,0.32)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <Badge variant="muted">Q{idx + 1}</Badge>
                  <Badge variant="blue">{item.category}</Badge>
                  <DifficultyBadge difficulty={item.difficulty} />
                </div>
                {item.is_correct ? (
                  <Badge variant="easy"><CheckCircle2 size={12} /> Correct</Badge>
                ) : (
                  <Badge variant="hard"><XCircle size={12} /> {item.selected_index === null ? 'Unanswered' : 'Incorrect'}</Badge>
                )}
              </div>
              <h4 style={{ margin: '0 0 12px', fontSize: 15 }}>{item.question}</h4>
              <div style={{ display: 'grid', gap: 6, marginBottom: 12 }}>
                {item.options.map((opt, optIdx) => {
                  const isRight = optIdx === item.correct_index;
                  const isChosen = optIdx === item.selected_index;
                  let bg = 'rgba(8,13,30,0.5)';
                  let border = 'var(--border-subtle)';
                  if (isRight) {
                    bg = 'rgba(16,185,129,0.14)';
                    border = 'rgba(16,185,129,0.45)';
                  } else if (isChosen && !isRight) {
                    bg = 'rgba(244,63,94,0.14)';
                    border = 'rgba(244,63,94,0.45)';
                  }
                  return (
                    <div
                      key={opt}
                      style={{
                        padding: '9px 12px',
                        borderRadius: 9,
                        border: `1px solid ${border}`,
                        background: bg,
                        fontSize: 13.5,
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: 8,
                      }}
                    >
                      <span><strong>{LETTERS[optIdx]}.</strong> {opt}</span>
                      {isRight && <span style={{ color: '#6ee7b7', fontSize: 12, fontWeight: 600 }}>Correct Answer</span>}
                      {isChosen && !isRight && <span style={{ color: '#fda4af', fontSize: 12, fontWeight: 600 }}>Your Choice</span>}
                    </div>
                  );
                })}
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', background: 'rgba(139,92,246,0.08)', padding: '10px 12px', borderRadius: 9 }}>
                <strong style={{ color: '#ddd6fe' }}>Explanation:</strong> {item.explanation}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // MODE: SETUP & HISTORY
  return (
    <div>
      {error && <ErrorBanner message={error} />}

      <div className="grid-2">
        <div className="card card-gradient">
          <div className="card-header">
            <div>
              <h3>Configure Mock Test</h3>
              <p>{meta?.total_mcqs || 0} MCQs available across 9 CS categories</p>
            </div>
            <Badge variant="blue">Timed</Badge>
          </div>

          <div className="form-field">
            <label htmlFor="mock-category">Topic Category</label>
            <select
              id="mock-category"
              className="select select-full"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="All">All Topics (Mixed Placement Test)</option>
              {meta?.categories.map((c) => (
                <option key={c.category} value={c.category}>
                  {c.category} ({c.count} MCQs)
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="mock-difficulty">Difficulty Level</label>
            <select
              id="mock-difficulty"
              className="select select-full"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
            >
              <option value="All">All Difficulties</option>
              <option value="Easy">Easy</option>
              <option value="Medium">Medium</option>
              <option value="Hard">Hard</option>
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="mock-count">Number of Questions</label>
            <select
              id="mock-count"
              className="select select-full"
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
            >
              <option value={5}>5 Questions (5 min)</option>
              <option value={10}>10 Questions (10 min)</option>
              <option value={15}>15 Questions (15 min)</option>
              <option value={20}>20 Questions (20 min)</option>
            </select>
          </div>

          <button type="button" className="btn btn-primary" style={{ width: '100%', marginTop: 8 }} onClick={startTest}>
            <Play size={16} /> Start Timed Mock Test
          </button>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <History size={17} style={{ color: 'var(--accent-blue)' }} /> Recent Attempts
              </h3>
              <p>Click any past attempt to review answers and explanations</p>
            </div>
          </div>

          {history.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: 13.5, margin: '24px 0' }}>
              No attempts saved yet. Start your first mock test to track scores over time!
            </p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Topic</th>
                    <th>Score</th>
                    <th>Result</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {history.slice(0, 8).map((item) => (
                    <tr key={item.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{item.category}</div>
                        <small style={{ color: 'var(--text-muted)' }}>{item.difficulty} • {item.created_at.slice(0, 10)}</small>
                      </td>
                      <td>
                        <Badge variant={item.score_percent >= 75 ? 'easy' : item.score_percent >= 50 ? 'medium' : 'hard'}>
                          {item.score_percent}%
                        </Badge>
                      </td>
                      <td style={{ color: 'var(--text-secondary)' }}>
                        {item.correct_answers}/{item.total_questions}
                      </td>
                      <td>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => viewAttempt(item.id)}>
                          <Eye size={14} /> Review
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
