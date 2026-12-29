const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/$/, '');

async function request(path, options = {}) {
  const url = `${API_BASE}${path}`;
  const config = {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  };

  let response;
  try {
    response = await fetch(url, config);
  } catch {
    throw new Error(
      `Cannot connect to the backend at ${API_BASE}. Make sure FastAPI is running.`
    );
  }

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const message =
      (typeof data === 'object' && data?.detail) ||
      `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  return data;
}

export const api = {
  // Dashboard & Profile
  getDashboard: () => request('/api/dashboard'),
  getAnalytics: () => request('/api/analytics'),
  getProfile: () => request('/api/profile'),
  updateProfile: (payload) =>
    request('/api/profile', { method: 'PUT', body: JSON.stringify(payload) }),
  resetProgress: () =>
    request('/api/profile/reset-progress', { method: 'POST' }),

  // Technical Questions
  getTechnicalCategories: () => request('/api/technical/categories'),
  getTechnicalQuestions: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '' && value !== false) {
        query.set(key, String(value));
      }
    });
    const qs = query.toString();
    return request(`/api/technical/questions${qs ? `?${qs}` : ''}`);
  },
  toggleTechnicalComplete: (id) =>
    request(`/api/technical/questions/${id}/complete`, { method: 'PATCH' }),
  toggleTechnicalBookmark: (id) =>
    request(`/api/technical/questions/${id}/bookmark`, { method: 'PATCH' }),

  // HR Preparation
  getHRQuestions: () => request('/api/hr/questions'),
  saveHRAnswer: (id, user_answer) =>
    request(`/api/hr/questions/${id}/answer`, {
      method: 'PUT',
      body: JSON.stringify({ user_answer }),
    }),

  // Mock Tests
  getMockTestMeta: () => request('/api/mock-tests/meta'),
  startMockTest: ({ category, difficulty, count }) => {
    const query = new URLSearchParams({ category, difficulty, count: String(count) });
    return request(`/api/mock-tests/start?${query.toString()}`);
  },
  submitMockTest: (payload) =>
    request('/api/mock-tests/submit', { method: 'POST', body: JSON.stringify(payload) }),
  getMockTestHistory: () => request('/api/mock-tests/history'),
  getMockTestDetail: (id) => request(`/api/mock-tests/history/${id}`),

  // Smart Answer Evaluator
  getEvaluatorQuestions: () => request('/api/evaluator/questions'),
  evaluateAnswer: (payload) =>
    request('/api/evaluator/evaluate', { method: 'POST', body: JSON.stringify(payload) }),
  getEvaluationHistory: () => request('/api/evaluator/history'),

  // Coding Practice
  getCodingProblems: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value && value !== 'All') query.set(key, value);
    });
    const qs = query.toString();
    return request(`/api/coding/problems${qs ? `?${qs}` : ''}`);
  },
  saveCodingDraft: (id, user_code) =>
    request(`/api/coding/problems/${id}/draft`, {
      method: 'PUT',
      body: JSON.stringify({ user_code }),
    }),
  toggleCodingComplete: (id) =>
    request(`/api/coding/problems/${id}/complete`, { method: 'PATCH' }),

  // Study Roadmap
  getRoadmap: () => request('/api/roadmap'),
  toggleRoadmapTask: (id) =>
    request(`/api/roadmap/tasks/${id}/toggle`, { method: 'PATCH' }),
};
