const TOKEN_KEY = 'smart_study_hub_token';

export const API_BASE_URL = (
  import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5000/api' : '/api')
).replace(/\/$/, '');

export const apiUrl = (path) => `${API_BASE_URL}${path}`;

export const getStoredToken = () => {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
};

export const setStoredToken = (token) => {
  if (typeof window === 'undefined') return;
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Ignore storage errors in restricted browser contexts.
  }
};

export async function fetchBranches() {
  const response = await fetch(apiUrl('/resources/branches'));
  if (!response.ok) throw new Error('Failed to load branches. Please try again.');
  return response.json();
}

function formatApiError(data, fallback) {
  if (data?.error && data?.details) return `${data.error} ${data.details}`;
  return data?.error || fallback;
}

export async function apiSignup({ name, email, password }) {
  const response = await fetch(apiUrl('/auth/signup'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(formatApiError(data, 'Failed to create account.'));
  return data;
}

export async function apiLogin({ email, password }) {
  const response = await fetch(apiUrl('/auth/login'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(formatApiError(data, 'Failed to sign in.'));
  return data;
}

export async function apiLogout(token) {
  if (!token) return;
  await fetch(apiUrl('/auth/logout'), {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  }).catch(() => { });
}

export async function loadProfile(token) {
  const response = await fetch(apiUrl('/users/profile'), {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.error || 'Failed to load profile.');
    err.status = response.status;
    throw err;
  }
  return data;
}
