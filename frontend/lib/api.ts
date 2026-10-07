//Makes authenticated API requests

import { getAccessToken, refreshSession, setAccessToken } from './auth';
import { API_BASE_URL } from './config';

export async function apiFetch(path: string, options: RequestInit = {}) {
  const doFetch = () => {
    const token = getAccessToken();
    return fetch(`${API_BASE_URL}${path}`, {
      ...options,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
        ...options.headers,
      },
    });
  };

  let res = await doFetch();

  // Don't auto-refresh-and-retry on the auth endpoints themselves —
  // a 401 from /auth/login means "wrong password," not "expired session."
  const isAuthRoute = path.startsWith('/auth/');

  if (res.status === 401 && !isAuthRoute) {
    const refreshed = await refreshSession();
    if (refreshed) {
      res = await doFetch();
    } else {
      setAccessToken(null);
      if (typeof window !== 'undefined') {
        // This utility is outside React, so use a full navigation for auth expiry.
        window.location.replace('/login');
      }
      throw new Error('Session expired');
    }
  }

  if (!res.ok) {
    throw new Error(`API error: ${res.status}`);
  }

  return res.json();
}