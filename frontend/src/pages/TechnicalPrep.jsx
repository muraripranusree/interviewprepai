import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Bookmark,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Search,
} from 'lucide-react';
import { api } from '../api/client';
import {
  Badge,
  DifficultyBadge,
  EmptyState,
  ErrorBanner,
  LoadingState,
  ProgressBar,
} from '../components/UI';

export default function TechnicalPrep({ refreshKey }) {
  const [categories, setCategories] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedDifficulty, setSelectedDifficulty] = useState('All');
  const [search, setSearch] = useState('');
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [completedOnly, setCompletedOnly] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadCategories = useCallback(async () => {
    try {
      const cats = await api.getTechnicalCategories();
      setCategories(cats);
    } catch {
      // Surface main error from question fetch
    }
  }, []);

  const loadQuestions = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.getTechnicalQuestions({
        category: selectedCategory,
        difficulty: selectedDifficulty,
        search,
        bookmarked_only: bookmarkedOnly,
        completed_only: completedOnly,
      });
      setQuestions(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [selectedCategory, selectedDifficulty, search, bookmarkedOnly, completedOnly]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories, refreshKey]);

  useEffect(() => {
    const timer = setTimeout(loadQuestions, 160);
    return () => clearTimeout(timer);
  }, [loadQuestions, refreshKey]);

  const handleToggleComplete = async (id) => {
    try {
      const updated = await api.toggleTechnicalComplete(id);
      setQuestions((prev) => prev.map((q) => (q.id === id ? updated : q)));
      loadCategories();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleToggleBookmark = async (id) => {
    try {
      const updated = await api.toggleTechnicalBookmark(id);
      setQuestions((prev) => {
        const next = prev.map((q) => (q.id === id ? updated : q));
        return bookmarkedOnly ? next.filter((q) => q.is_bookmarked) : next;
      });
      loadCategories();
    } catch (err) {
      setError(err.message);
    }
  };

  const totalQs = categories.reduce((sum, c) => sum + c.total, 0);
  const totalDone = categories.reduce((sum, c) => sum + c.completed, 0);
  const totalBookmarked = categories.reduce((sum, c) => sum + c.bookmarked, 0);

  return (
    <div>
      <div className="card card-gradient" style={{ marginBottom: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap', marginBottom: 12 }}>
          <div>
            <h3 style={{ margin: 0 }}>Technical Question Bank</h3>
            <p style={{ margin: '3px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
              Master {totalQs} curated questions across {categories.length} placement subjects
            </p>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Badge variant="easy">{totalDone}/{totalQs} Completed</Badge>
            <Badge variant="medium">{totalBookmarked} Bookmarked</Badge>
          </div>
        </div>
        <ProgressBar value={totalQs ? (totalDone / totalQs) * 100 : 0} variant="green" />
      </div>

      <div className="pill-tabs">
        <button
          type="button"
          className={`pill-tab ${selectedCategory === 'All' ? 'active' : ''}`}
          onClick={() => setSelectedCategory('All')}
        >
          All ({totalQs})
        </button>
        {categories.map((cat) => (
          <button
            type="button"
            key={cat.name}
            className={`pill-tab ${selectedCategory === cat.name ? 'active' : ''}`}
            onClick={() => setSelectedCategory(cat.name)}
          >
            {cat.name.replace('Data Structures and Algorithms', 'DSA').replace('Object-Oriented Programming', 'OOP')} ({cat.completed}/{cat.total})
          </button>
        ))}
      </div>

      <div className="filter-bar">
        <div className="search-box">
          <Search size={16} />
          <input
            className="input"
            placeholder="Search questions, explanations, or concepts..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="select"
          value={selectedDifficulty}
          onChange={(e) => setSelectedDifficulty(e.target.value)}
          aria-label="Filter by difficulty"
        >
          <option value="All">All Difficulties</option>
          <option value="Easy">Easy</option>
          <option value="Medium">Medium</option>
          <option value="Hard">Hard</option>
        </select>
        <button
          type="button"
          className={`btn btn-sm ${bookmarkedOnly ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setBookmarkedOnly((v) => !v)}
        >
          <Bookmark size={14} /> Bookmarked
        </button>
        <button
          type="button"
          className={`btn btn-sm ${completedOnly ? 'btn-success' : 'btn-secondary'}`}
          onClick={() => setCompletedOnly((v) => !v)}
        >
          <CheckCircle2 size={14} /> Completed
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadQuestions} />}

      {loading ? (
        <LoadingState message="Loading technical questions..." />
      ) : questions.length === 0 ? (
        <EmptyState
          title="No matching questions"
          description="Try clearing your search query or switching category and difficulty filters."
          action={
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setSelectedCategory('All');
                setSelectedDifficulty('All');
                setSearch('');
                setBookmarkedOnly(false);
                setCompletedOnly(false);
              }}
            >
              Reset Filters
            </button>
          }
        />
      ) : (
        <div>
          {questions.map((q) => {
            const isOpen = expandedId === q.id;
            return (
              <div className={`question-card ${q.is_completed ? 'completed' : ''}`} key={q.id}>
                <div
                  className="question-summary"
                  onClick={() => setExpandedId(isOpen ? null : q.id)}
                >
                  <div className="question-main">
                    <div className="question-meta">
                      <Badge variant="purple">{q.category}</Badge>
                      <DifficultyBadge difficulty={q.difficulty} />
                      {q.is_completed && <Badge variant="easy">Completed</Badge>}
                    </div>
                    <h4 className="question-title">{q.title}</h4>
                  </div>

                  <div className="question-actions" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className={`icon-btn ${q.is_bookmarked ? 'active-bookmarked' : ''}`}
                      onClick={() => handleToggleBookmark(q.id)}
                      title={q.is_bookmarked ? 'Remove bookmark' : 'Bookmark question'}
                      aria-label="Toggle bookmark"
                    >
                      <Bookmark size={16} fill={q.is_bookmarked ? 'currentColor' : 'none'} />
                    </button>
                    <button
                      type="button"
                      className={`icon-btn ${q.is_completed ? 'active-completed' : ''}`}
                      onClick={() => handleToggleComplete(q.id)}
                      title={q.is_completed ? 'Mark as incomplete' : 'Mark as completed'}
                      aria-label="Toggle completed"
                    >
                      <CheckCircle2 size={16} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => setExpandedId(isOpen ? null : q.id)}
                      aria-label={isOpen ? 'Collapse answer' : 'Expand answer'}
                    >
                      {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                    </button>
                  </div>
                </div>

                {isOpen && (
                  <div className="question-body">
                    <p className="answer-text">{q.answer}</p>
                    <div style={{ marginBottom: 14 }}>
                      <div style={{ fontSize: 11.5, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)', fontWeight: 700, marginBottom: 8 }}>
                        Important Concepts
                      </div>
                      <div className="inline-chip-row">
                        {q.concepts.map((concept) => (
                          <Badge key={concept} variant="blue">{concept}</Badge>
                        ))}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      <Link
                        to={`/evaluator?type=technical&id=${q.id}`}
                        className="btn btn-primary btn-sm"
                      >
                        <BrainCircuit size={14} /> Practice & Evaluate Answer
                      </Link>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleToggleComplete(q.id)}
                      >
                        {q.is_completed ? 'Mark Incomplete' : 'Mark as Completed'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
