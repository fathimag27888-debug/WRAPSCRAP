const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

const RETRY_DELAYS_MS = [400, 1000, 2000];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isNetworkError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return (
    error.name === 'TypeError' ||
    /failed to fetch|networkerror|load failed|fetch failed|network request failed/i.test(error.message)
  );
}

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

  const method = (options.method || 'GET').toUpperCase();
  const canRetry = method === 'GET' || method === 'HEAD';
  const attempts = canRetry ? RETRY_DELAYS_MS.length + 1 : 1;
  let lastNetworkError: unknown = null;

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    let res: Response;
    try {
      res = await fetch(`${API_BASE}${path}`, { ...options, headers, credentials: 'include' });
    } catch (error) {
      lastNetworkError = error;
      if (!isNetworkError(error) || !canRetry || attempt === attempts - 1) break;
      await sleep(RETRY_DELAYS_MS[attempt] ?? 2000);
      continue;
    }

    const data = await res.json().catch(() => ({}));

    // The API is reachable. If it reports a temporary gateway error, retry GET requests.
    if (canRetry && [502, 503, 504].includes(res.status) && attempt < attempts - 1) {
      await sleep(RETRY_DELAYS_MS[attempt] ?? 2000);
      continue;
    }

    if (!res.ok) {
      const payload = data as { message?: string | string[]; error?: string };
      const message = Array.isArray(payload.message) ? payload.message.join(', ') : payload.message;
      const err = new Error(message || payload.error || `Request failed (${res.status})`) as Error & {
        status?: number;
      };
      err.status = res.status;
      throw err;
    }
    return data as T;
  }

  // Do not show the raw browser "Failed to fetch" text. Retry and explain clearly.
  const err = new Error(
    `Cannot reach the WRAPSCRAP API at ${API_BASE}. The server may be starting. The monitor will retry automatically.`,
  ) as Error & { status?: number; networkError?: boolean; cause?: unknown };
  err.status = 0;
  err.networkError = true;
  err.cause = lastNetworkError;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('wrapscrap-api-offline'));
  }
  throw err;
}
