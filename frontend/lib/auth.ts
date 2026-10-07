//Manages authentication state/tokens
import { API_BASE_URL } from "./config";

let accessToken: string | null = null;
let listeners: Array<() => void> = []; //again
let refreshInFlight: Promise<boolean> | null = null;//prevents 2 simultaneous refreshes

function notify(){
  listeners.forEach((l) => l());
}

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessToken(token: string | null) {
  accessToken = token;
  notify();
}

export function isLoggedIn(): boolean {
  return !!accessToken;
}

// Lets Nav re-render when the token changes for reasons other than
// navigation (e.g. a background refresh from apiFetch's 401 handler).
export function subscribe(listener: () => void): () => void {
  listeners.push(listener);
  return () => { listeners = listeners.filter((l) => l !== listener); };
} //again

// Single-flight: shared between the initial-load check (ensureSession)
// and apiFetch's mid-session 401 handler, so two near-simultaneous
// triggers don't fire two refreshes and trip the backend's reuse detection.
export function refreshSession(): Promise<boolean> {
  refreshInFlight ??= fetch(`${API_BASE_URL}/auth/refresh`, //confirming that the refreshes is not happening now.
    {method: 'POST',
    credentials: 'include', // includes the cookie with rehhq
  })
    .then(async (res) => {
      if (!res.ok) { setAccessToken(null); return false; }
      const data = await res.json();
      setAccessToken(data.accessToken);
      return true;
    })
    .catch(() => { setAccessToken(null); return false; })
    .finally(() => { refreshInFlight = null; });

  return refreshInFlight;
}

// Called once on app/route mount to restore a session after a reload,
// since the in-memory token doesn't survive one.
export function ensureSession(): Promise<boolean> {
  if (accessToken) return Promise.resolve(true);
  return refreshSession();
}

export async function logout() {
  await fetch(
    `${API_BASE_URL}/auth/logout`, 
    { 
      method: 'POST', 
      credentials: 'include' 
    }).catch(() => {});
  setAccessToken(null);
}