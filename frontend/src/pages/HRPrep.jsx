import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Lightbulb,
  Save,
  Sparkles,
} from 'lucide-react';
import { api } from '../api/client';
import { Badge, ErrorBanner, LoadingState, ProgressBar } from '../components/UI';

export default function HRPrep({ refreshKey }) {
  const [questions, setQuestions] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [draft, setDraft] = useState('');
  const [showSample, setShowSample] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const loadHR = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.getHRQuestions();
      setQuestions(data);
      if (data.length > 0 && !activeId) {
        setActiveId(data[0].id);
        setDraft(data[0].user_answer || '');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [activeId]);

  useEffect(() => {
    loadHR();
  }, [refreshKey]);

  const activeQuestion = questions.find((q) => q.id === activeId) || questions[0];

  const selectQuestion = (q) => {
    setActiveId(q.id);
    setDraft(q.user_answer || '');
    setShowSample(false);
    setStatusMsg('');
  };

  const handleSave = async () => {
    if (!activeQuestion) return;
    setSaving(true);
    setError('');
    setStatusMsg('');
    try {
      const updated = await api.saveHRAnswer(activeQuestion.id, draft);
      setQuestions((prev) => prev.map((q) => (q.id === updated.id ? updated : q)));
      setStatusMsg(draft.trim() ? 'Answer saved & feedback updated!' : 'Saved empty draft.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState message="Loading HR interview questions..." />;
  if (error && questions.length === 0) return <ErrorBanner message={error} onRetry={loadHR} />;

  const answeredCount = questions.filter((q) => q.user_answer?.trim()).length;

  return (
    <div>
      {error && <ErrorBanner message={error} />}

      <div className="card card-gradient" style={{ marginBottom: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap', marginBottom: 10 }}>
          <div>
            <h3 style={{ margin: 0 }}>HR & Behavioral Interview Lab</h3>
            <p style={{ margin: '3px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
              Write your personal stories and receive instant rule-based improvement suggestions.
            </p>
          </div>
          <Badge variant="easy">{answeredCount}/{questions.length} Drafted</Badge>
        </div>
        <ProgressBar value={questions.length ? (answeredCount / questions.length) * 100 : 0} variant="amber" />
      </div>

      <div className="split-layout">
        <div className="side-list">
          {questions.map((q) => {
            const hasAnswer = Boolean(q.user_answer?.trim());
            return (
              <button
                type="button"
                key={q.id}
                className={`side-item ${activeQuestion?.id === q.id ? 'active' : ''}`}
                onClick={() => selectQuestion(q)}
              >
                <div className="side-item-title">
                  <span>{q.question}</span>
                  {hasAnswer && <CheckCircle2 size={15} style={{ color: 'var(--success)', flexShrink: 0 }} />}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <Badge variant="purple">{q.category}</Badge>
                  {q.last_score !== null && q.last_score !== undefined && (
                    <Badge variant={q.last_score >= 70 ? 'easy' : 'medium'}>{q.last_score}/100</Badge>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {activeQuestion && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <div className="card">
              <div className="card-header">
                <div>
                  <Badge variant="purple">{activeQuestion.category}</Badge>
                  <h3 style={{ fontSize: 20, marginTop: 10 }}>{activeQuestion.question}</h3>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowSample((v) => !v)}
                >
                  {showSample ? <EyeOff size={15} /> : <Eye size={15} />}
                  {showSample ? 'Hide Sample' : 'View Sample'}
                </button>
              </div>

              <div style={{ background: 'rgba(139,92,246,0.08)', border: '1px solid rgba(139,92,246,0.22)', borderRadius: 12, padding: 14, marginBottom: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12.5, fontWeight: 700, color: '#ddd6fe', marginBottom: 8 }}>
                  <Lightbulb size={15} /> Answer Tips
                </div>
                <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--text-secondary)', fontSize: 13.5, display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {activeQuestion.tips.map((tip) => (
                    <li key={tip}>{tip}</li>
                  ))}
                </ul>
              </div>

              {showSample && (
                <div style={{ background: 'rgba(56,189,248,0.08)', border: '1px solid rgba(56,189,248,0.25)', borderRadius: 12, padding: 14, marginBottom: 16 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#7dd3fc', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Sample Strong Answer
                  </div>
                  <p style={{ margin: 0, fontSize: 13.5, color: '#e0f2fe', lineHeight: 1.68 }}>
                    {activeQuestion.sample_answer}
                  </p>
                </div>
              )}

              <div className="form-field">
                <label htmlFor="hr-answer">Your Answer</label>
                <textarea
                  id="hr-answer"
                  className="textarea"
                  style={{ minHeight: 170 }}
                  placeholder="Write your personalized answer here (aim for 50–180 words with a concrete example)..."
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: 12, color: 'var(--text-muted)' }}>
                  <span>{draft.trim() ? draft.trim().split(/\s+/).length : 0} words</span>
                  <span>Tip: include key themes like {activeQuestion.keywords.slice(0, 4).join(', ')}</span>
                </div>
              </div>

              {statusMsg && <div className="notice-banner notice-success">{statusMsg}</div>}

              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-primary" onClick={handleSave} disabled={saving}>
                  <Save size={15} /> {saving ? 'Saving...' : 'Save & Analyze Answer'}
                </button>
              </div>
            </div>

            {activeQuestion.feedback && (
              <div className="card">
                <div className="card-header">
                  <div>
                    <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Sparkles size={17} style={{ color: 'var(--accent-blue)' }} />
                      Rule-Based Feedback & Suggestions
                    </h3>
                    <p>{activeQuestion.feedback.evaluator_note}</p>
                  </div>
                  <Badge variant={activeQuestion.feedback.score >= 70 ? 'easy' : activeQuestion.feedback.score >= 50 ? 'medium' : 'hard'}>
                    {activeQuestion.feedback.score}/100 • {activeQuestion.feedback.rating}
                  </Badge>
                </div>

                <div className="grid-2" style={{ marginBottom: 14 }}>
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#6ee7b7', marginBottom: 8 }}>
                      Key Themes Covered ({activeQuestion.feedback.concepts_covered.length})
                    </div>
                    <div className="inline-chip-row">
                      {activeQuestion.feedback.concepts_covered.length > 0 ? (
                        activeQuestion.feedback.concepts_covered.map((c) => (
                          <Badge key={c} variant="easy">{c}</Badge>
                        ))
                      ) : (
                        <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>None detected yet.</span>
                      )}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#fda4af', marginBottom: 8 }}>
                      Missing Useful Themes ({activeQuestion.feedback.missing_concepts.length})
                    </div>
                    <div className="inline-chip-row">
                      {activeQuestion.feedback.missing_concepts.length > 0 ? (
                        activeQuestion.feedback.missing_concepts.slice(0, 6).map((c) => (
                          <Badge key={c} variant="hard">{c}</Badge>
                        ))
                      ) : (
                        <span style={{ fontSize: 13, color: '#6ee7b7' }}>Great theme coverage!</span>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>
                    Suggestions to Improve
                  </div>
                  <ul style={{ margin: 0, paddingLeft: 18, color: '#dbeafe', fontSize: 13.5, display: 'flex', flexDirection: 'column', gap: 5 }}>
                    {activeQuestion.feedback.suggestions.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
