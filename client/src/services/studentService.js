import { authService, API_URL } from './authService';

// Student API service — all calls use the Vite proxy (/api → http://localhost:5001)
const BASE = `${API_URL}/api/student`;

function getAuthHeaders() {
  const token = authService.getToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function request(method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: getAuthHeaders(),
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (res.status === 401) {
    authService.handleExpiredSession();
    throw new Error('Your session has expired. Please sign in again.');
  }
  let data;
  try {
    data = await res.json();
  } catch {
    throw new Error(`Unable to reach server (${res.status} ${res.statusText || 'Bad Gateway'}). Please ensure the backend server is running.`);
  }
  if (!res.ok) throw new Error(data.message || 'Request failed');
  return data;
}

// Dashboard
export const studentDashboardApi = {
  get: () => request('GET', '/dashboard'),
};

// Aptitude
export const aptitudeApi = {
  listTests: () => request('GET', '/aptitude/tests'),
  getTest: (id) => request('GET', `/aptitude/tests/${id}`),
  submitTest: (id, answers) => request('POST', `/aptitude/tests/${id}/submit`, { answers }),
  getResults: () => request('GET', '/aptitude/results'),
};

// Coding
export const profileApi = {
  get: () => request('GET', '/profile'),
  update: (data) => request('PUT', '/profile', data),
  changePassword: (currentPassword, newPassword) => request('PUT', '/profile/password', { currentPassword, newPassword }),
};

export const activityApi = {
  get: () => request('GET', '/activity'),
};

export const codingApi = {
  listProblems: () => request('GET', '/coding/problems'),
  getProblem: (id) => request('GET', `/coding/problems/${id}`),
  runCode: (id, code, language) => request('POST', `/coding/problems/${id}/run`, { code, language }),
  submitCode: (id, code, language) => request('POST', `/coding/problems/${id}/submit`, { code, language }),
};

// Interview
export const interviewApi = {
  listTopics: (category) => request('GET', `/interview/topics${category ? `?category=${category}` : ''}`),
  getQuestions: (topicId) => request('GET', `/interview/topics/${topicId}/questions`),
  submitAnswer: (topicId, topicTitle, answers, score, feedback, category) =>
    request('POST', '/interview/submit', { topicId, topicTitle, answers, score, feedback, category }),
  getSessions: () => request('GET', '/interview/sessions'),
};

// Resume
export const resumeApi = {
  get: () => request('GET', '/resume'),
  update: (data) => request('PUT', '/resume', data),
  export: () => request('POST', '/resume/export'),
};

// Companies
export const companiesApi = {
  list: () => request('GET', '/companies'),
  get: (id) => request('GET', `/companies/${id}`),
};

// Drives (student-facing: view + apply)
export const studentDrivesApi = {
  list: () => request('GET', '/drives'),
  get: (id) => request('GET', `/drives/${id}`),
  apply: (driveId) => request('POST', '/drives/apply', { driveId }),
  getMyApplications: () => request('GET', '/drives/applications'),
};

// Progress
export const progressApi = {
  get: () => request('GET', '/progress'),
  getAchievements: () => request('GET', '/achievements'),
};

// Notifications
export const notificationsApi = {
  get: () => request('GET', '/notifications'),
};
