const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

export function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('wrapscrap_access_token');
}

export function getRefreshToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('wrapscrap_refresh_token');
}

export function setTokens(accessToken: string, refreshToken: string) {
  localStorage.setItem('wrapscrap_access_token', accessToken);
  localStorage.setItem('wrapscrap_refresh_token', refreshToken);
}

export function clearTokens() {
  localStorage.removeItem('wrapscrap_access_token');
  localStorage.removeItem('wrapscrap_refresh_token');
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers, credentials: 'include' });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const payload = data as { message?: string | string[]; error?: string };
    const message = Array.isArray(payload.message) ? payload.message.join(', ') : payload.message;
    const err = new Error(message || payload.error || `Request failed (${res.status})`) as Error & { status?: number };
    err.status = res.status;
    throw err;
  }
  return data as T;
}
