import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  BrainCircuit,
  CheckCircle2,
  History,
  Info,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { api } from '../api/client';
import { Badge, ErrorBanner, LoadingState, ProgressBar } from '../components/UI';

export default function AnswerEvaluator({ refreshKey }) {
  const [searchParams] = useSearchParams();
  const [bank, setBank] = useState({ technical: [], hr: [] });
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [evaluating, setEvaluating] = useState(false);
  const [error, setError] = useState('');

  const [questionType, setQuestionType] = useState('technical');
  const [selectedId, setSelectedId] = useState('');
  const [customQuestion, setCustomQuestion] = useState('');
  const [customKeywords, setCustomKeywords] = useState('');
  const [userAnswer, setUserAnswer] = useState('');
  const [report, setReport] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [qBank, hist] = await Promise.all([
        api.getEvaluatorQuestions(),
        api.getEvaluationHistory(),
      ]);
      setBank(qBank);
      setHistory(hist);

      const paramType = searchParams.get('type');
      const paramId = searchParams.get('id');
      if (paramType === 'hr' && qBank.hr.length) {
        setQuestionType('hr');
        setSelectedId(paramId || String(qBank.hr[0].id));
      } else if (qBank.technical.length) {
        setQuestionType('technical');
        setSelectedId(paramId || String(qBank.technical[0].id));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [searchParams]);

  useEffect(() => {
    loadData();
  }, [loadData, refreshKey]);

  const activeList = questionType === 'hr' ? bank.hr : bank.technical;
  const activeQuestion =
    questionType === 'custom'
      ? null
      : activeList.find((q) => String(q.id) === String(selectedId)) || activeList[0];

  const handleTypeChange = (type) => {
    setQuestionType(type);
    setReport(null);
    if (type === 'technical' && bank.technical.length) {
      setSelectedId(String(bank.technical[0].id));
    } else if (type === 'hr' && bank.hr.length) {
      setSelectedId(String(bank.hr[0].id));
    }
  };

  const handleEvaluate = async (e) => {
    e.preventDefault();
    if (!userAnswer.trim()) {
      setError('Please write your answer before evaluating.');
      return;
    }
    setEvaluating(true);
    setError('');
    try {
      const payload = {
        question_type: questionType,
        question_id: questionType === 'custom' ? null : Number(activeQuestion?.id),
        custom_question: questionType === 'custom' ? customQuestion : null,
        custom_keywords: questionType === 'custom' ? customKeywords : null,
        user_answer: userAnswer,
      };
      const res = await api.evaluateAnswer(payload);
      setReport(res);
      const hist = await api.getEvaluationHistory();
      setHistory(hist);
    } catch (err) {
      setError(err.message);
    } finally {
      setEvaluating(false);
    }
  };

  if (loading) return <LoadingState message="Loading Smart Answer Evaluator..." />;

  const scoreColor =
    report?.score >= 80
      ? 'var(--success)'
      : report?.score >= 55
      ? 'var(--warning)'
      : 'var(--danger)';

  return (
    <div>
      <div className="notice-banner notice-info">
        <Info size={18} style={{ flexShrink: 0, marginTop: 1 }} />
        <div>
          <strong>Transparent Rule-Based Evaluator:</strong> This tool uses Python keyword matching,
          lightweight stemming, question relevance, length checks, and structure markers —{' '}
          <strong>not a generative AI or paid external API</strong>.
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      <div className="grid-2" style={{ alignItems: 'start' }}>
        <form className="card" onSubmit={handleEvaluate}>
          <div className="card-header">
            <div>
              <h3>Practice Your Answer</h3>
              <p>Select a question, type your response, and receive a 0–100 report.</p>
            </div>
            <Badge variant="purple">Rule-Based</Badge>
          </div>

          <div className="pill-tabs" style={{ marginBottom: 14 }}>
            <button
              type="button"
              className={`pill-tab ${questionType === 'technical' ? 'active' : ''}`}
              onClick={() => handleTypeChange('technical')}
            >
              Technical ({bank.technical.length})
            </button>
            <button
              type="button"
              className={`pill-tab ${questionType === 'hr' ? 'active' : ''}`}
              onClick={() => handleTypeChange('hr')}
            >
              HR ({bank.hr.length})
            </button>
            <button
              type="button"
              className={`pill-tab ${questionType === 'custom' ? 'active' : ''}`}
              onClick={() => handleTypeChange('custom')}
            >
              Custom Question
            </button>
          </div>

          {questionType !== 'custom' ? (
            <div className="form-field">
              <label htmlFor="eval-question">Interview Question</label>
              <select
                id="eval-question"
                className="select select-full"
                value={activeQuestion?.id || ''}
                onChange={(e) => {
                  setSelectedId(e.target.value);
                  setReport(null);
                }}
              >
                {activeList.map((q) => (
                  <option key={q.id} value={q.id}>
                    [{q.category}] {q.title}
                  </option>
                ))}
              </select>
              {activeQuestion && (
                <div style={{ marginTop: 10, padding: '10px 12px', borderRadius: 10, background: 'rgba(8,13,30,0.65)', border: '1px solid var(--border-subtle)', fontSize: 13 }}>
                  <div style={{ fontWeight: 600, marginBottom: 4 }}>{activeQuestion.title}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    Evaluated on {activeQuestion.keywords.length} expected concept keywords, relevance, depth, and structure.
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="form-field">
                <label htmlFor="custom-q">Custom Interview Question</label>
                <input
                  id="custom-q"
                  className="input"
                  placeholder="e.g., What is REST API and how does statelessness work?"
                  value={customQuestion}
                  onChange={(e) => setCustomQuestion(e.target.value)}
                  required
                />
              </div>
              <div className="form-field">
                <label htmlFor="custom-kw">Expected Keywords (comma-separated)</label>
                <input
                  id="custom-kw"
                  className="input"
                  placeholder="e.g., stateless, http, resource, json, get, post, client, server"
                  value={customKeywords}
                  onChange={(e) => setCustomKeywords(e.target.value)}
                />
              </div>
            </>
          )}

          <div className="form-field">
            <label htmlFor="eval-answer">Your Answer</label>
            <textarea
              id="eval-answer"
              className="textarea"
              style={{ minHeight: 190 }}
              placeholder="Explain clearly in your own words. Include core concepts, how it works, and a brief example..."
              value={userAnswer}
              onChange={(e) => setUserAnswer(e.target.value)}
              required
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: 12, color: 'var(--text-muted)' }}>
              <span>{userAnswer.trim() ? userAnswer.trim().split(/\s+/).length : 0} words</span>
              <span>Target: 35–180 words</span>
            </div>
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={evaluating}>
            <BrainCircuit size={16} /> {evaluating ? 'Analyzing Answer...' : 'Evaluate Answer'}
          </button>
        </form>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {!report ? (
            <div className="card" style={{ textAlign: 'center', padding: '52px 24px' }}>
              <div className="stat-icon purple" style={{ width: 56, height: 56, borderRadius: 16, margin: '0 auto 14px' }}>
                <Sparkles size={26} />
              </div>
              <h3 style={{ margin: '0 0 6px' }}>Ready for Evaluation</h3>
              <p style={{ margin: '0 auto', maxWidth: 360, fontSize: 13.5, color: 'var(--text-secondary)' }}>
                Write your answer on the left and click <strong>Evaluate Answer</strong> to see your score breakdown, covered concepts, missing terms, and suggestions.
              </p>
            </div>
          ) : (
            <div className="card card-gradient">
              <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginBottom: 20, flexWrap: 'wrap' }}>
                <div className="score-circle" style={{ borderColor: scoreColor }}>
                  <strong>{report.score}</strong>
                  <span>OUT OF 100</span>
                </div>
                <div style={{ flex: 1, minWidth: 200 }}>
                  <Badge variant={report.score >= 80 ? 'easy' : report.score >= 55 ? 'medium' : 'hard'}>
                    {report.rating}
                  </Badge>
                  <h3 style={{ margin: '8px 0 4px', fontSize: 17 }}>{report.question_title}</h3>
                  <p style={{ margin: 0, fontSize: 12.5, color: 'var(--text-secondary)' }}>
                    {report.word_count} words • {report.sentence_count} sentence(s)
                  </p>
                </div>
              </div>

              <div style={{ display: 'grid', gap: 12, marginBottom: 20 }}>
                {[
                  { label: 'Keyword & Concept Coverage', data: report.breakdown.keyword_coverage, variant: '' },
                  { label: 'Question Relevance', data: report.breakdown.question_relevance, variant: 'green' },
                  { label: 'Answer Length & Depth', data: report.breakdown.answer_length, variant: 'amber' },
                  { label: 'Structure & Clarity', data: report.breakdown.structure_clarity, variant: '' },
                ].map(({ label, data, variant }) => (
                  <div key={label}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 5 }}>
                      <span>{label}</span>
                      <strong>{data.score}/{data.max}</strong>
                    </div>
                    <ProgressBar value={(data.score / data.max) * 100} variant={variant} />
                  </div>
                ))}
              </div>

              <div className="grid-2" style={{ marginBottom: 14 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: '#6ee7b7', marginBottom: 8 }}>
                    <CheckCircle2 size={14} /> Concepts Covered ({report.concepts_covered.length})
                  </div>
                  <div className="inline-chip-row">
                    {report.concepts_covered.length ? (
                      report.concepts_covered.map((c) => <Badge key={c} variant="easy">{c}</Badge>)
                    ) : (
                      <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>No expected keywords matched yet.</span>
                    )}
                  </div>
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 700, color: '#fda4af', marginBottom: 8 }}>
                    <XCircle size={14} /> Missing Concepts ({report.missing_concepts.length})
                  </div>
                  <div className="inline-chip-row">
                    {report.missing_concepts.length ? (
                      report.missing_concepts.map((c) => <Badge key={c} variant="hard">{c}</Badge>)
                    ) : (
                      <span style={{ fontSize: 12.5, color: '#6ee7b7' }}>All expected concepts covered!</span>
                    )}
                  </div>
                </div>
              </div>

              <div style={{ background: 'rgba(8,13,30,0.65)', border: '1px solid var(--border-subtle)', borderRadius: 12, padding: 14 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: '#bae6fd', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Suggestions to Improve
                </div>
                <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13.5, color: '#e2e8f0', display: 'flex', flexDirection: 'column', gap: 5 }}>
                  {report.suggestions.map((s) => <li key={s}>{s}</li>)}
                </ul>
              </div>
            </div>
          )}

          <div className="card">
            <div className="card-header" style={{ marginBottom: 12 }}>
              <div>
                <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <History size={16} style={{ color: 'var(--accent-blue)' }} /> Recent Evaluations
                </h3>
                <p>Click a past report to reload it</p>
              </div>
            </div>
            {history.length === 0 ? (
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)' }}>No evaluations saved yet.</p>
            ) : (
              <div className="activity-list">
                {history.slice(0, 6).map((item) => (
                  <button
                    type="button"
                    key={item.id}
                    className="activity-item"
                    style={{ width: '100%', cursor: 'pointer', textAlign: 'left' }}
                    onClick={() => {
                      setReport({
                        ...item,
                        word_count: item.user_answer.trim().split(/\s+/).length,
                        sentence_count: item.user_answer.split(/[.!?]+/).filter((s) => s.trim()).length,
                      });
                    }}
                  >
                    <div className="activity-info">
                      <strong>{item.question_title}</strong>
                      <small>{item.question_type.toUpperCase()} • {item.created_at.slice(0, 10)}</small>
                    </div>
                    <Badge variant={item.score >= 80 ? 'easy' : item.score >= 55 ? 'medium' : 'hard'}>
                      {item.score}/100
                    </Badge>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
