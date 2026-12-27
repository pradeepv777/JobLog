const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

type UnauthorizedHandler = () => void;
let onUnauthorizedCallback: UnauthorizedHandler | null = null;

export const setOnUnauthorized = (callback: UnauthorizedHandler) => {
  onUnauthorizedCallback = callback;
};

export class ApiError extends Error {
  status: number;
  data?: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

export const getToken = (): string | null => {
  return localStorage.getItem('access_token') || sessionStorage.getItem('access_token');
};

export const setToken = (token: string, rememberMe: boolean = true): void => {
  // Cookies are authoritative; clear any legacy Web Storage tokens
  void token;
  void rememberMe;
  localStorage.removeItem('access_token');
  sessionStorage.removeItem('access_token');
};

const CACHE_TTL_MS = 60_000;
const getCache = new Map<string, { data: unknown; ts: number }>();
const inFlightGets = new Map<string, Promise<unknown>>();

type NetworkBusyListener = (busy: boolean) => void;
const networkListeners = new Set<NetworkBusyListener>();
let inFlightCount = 0;

const updateInFlight = (delta: number) => {
  inFlightCount = Math.max(0, inFlightCount + delta);
  const busy = inFlightCount > 0;
  networkListeners.forEach((cb) => cb(busy));
};

export const subscribeNetworkBusy = (cb: NetworkBusyListener): (() => void) => {
  networkListeners.add(cb);
  cb(inFlightCount > 0);
  return () => {
    networkListeners.delete(cb);
  };
};

export const peekCachedGet = <T>(endpoint: string): T | null => {
  const cached = getCache.get(endpoint);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.data as T;
  }
  return null;
};

export const clearApiCache = (): void => {
  getCache.clear();
  inFlightGets.clear();
};

export const removeToken = (): void => {
  clearApiCache();
  localStorage.removeItem('access_token');
  sessionStorage.removeItem('access_token');
  localStorage.removeItem('user_meta');
  sessionStorage.removeItem('user_meta');
};

let refreshPromise: Promise<boolean> | null = null;
const trySilentRefresh = async (): Promise<boolean> => {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
      });
      return res.ok;
    } catch {
      return false;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
};

interface RequestOptions extends RequestInit {
  isFormData?: boolean;
  skipAuthRedirect?: boolean;
}

let hasNotifiedUnauthorized = false;

const handleUnauthorized = () => {
  if (hasNotifiedUnauthorized) return;
  hasNotifiedUnauthorized = true;
  removeToken();
  if (onUnauthorizedCallback) {
    onUnauthorizedCallback();
  }
  setTimeout(() => {
    hasNotifiedUnauthorized = false;
  }, 500);
};

const parseErrorDetail = async (response: Response): Promise<{ message: string | null; data: unknown }> => {
  let message: string | null = null;
  let data: unknown = null;

  try {
    data = await response.json();
    if (typeof data === 'object' && data !== null) {
      const dict = data as Record<string, unknown>;
      if (typeof dict.detail === 'string' && dict.detail.trim()) {
        message = dict.detail.trim();
      } else if (Array.isArray(dict.detail) && dict.detail.length > 0) {
        const firstErr = dict.detail[0];
        message = firstErr.msg
          ? `${firstErr.loc?.slice(-1)[0] || 'Field'}: ${firstErr.msg}`
          : 'Invalid input provided.';
      }
    }
  } catch {
    // Not a JSON response
  }

  return { message, data };
};

export async function request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const { isFormData, skipAuthRedirect, ...fetchOptions } = options;
  const method = (fetchOptions.method || 'GET').toUpperCase();
  const token = skipAuthRedirect ? null : getToken();
  const cacheable = method === 'GET' && !skipAuthRedirect && endpoint !== '/auth/me';

  if (cacheable) {
    const cached = getCache.get(endpoint);
    if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
      return cached.data as T;
    }
    const existing = inFlightGets.get(endpoint);
    if (existing) {
      return existing as Promise<T>;
    }
  } else if (method !== 'GET') {
    clearApiCache();
  }

  const url = `${API_BASE_URL}${endpoint}`;
  const headers: Record<string, string> = {
    ...(fetchOptions.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  if (!isFormData && !headers['Content-Type'] && fetchOptions.body && typeof fetchOptions.body === 'string') {
    headers['Content-Type'] = 'application/json';
  }

  const exec = (async (): Promise<T> => {
    updateInFlight(1);
    try {
      let response = await fetch(url, {
        ...fetchOptions,
        credentials: 'include',
        headers,
      });

      if (response.status === 401 && !skipAuthRedirect) {
        const refreshed = await trySilentRefresh();
        if (refreshed) {
          response = await fetch(url, {
            ...fetchOptions,
            credentials: 'include',
            headers,
          });
        }
      }

      if (response.status === 401) {
        if (!skipAuthRedirect) {
          handleUnauthorized();
          throw new ApiError('Your session has expired. Please log in again.', 401);
        }

        const { message, data } = await parseErrorDetail(response);
        throw new ApiError(message || 'Incorrect email or password.', 401, data);
      }

      if (response.status === 204) {
        return {} as T;
      }

      if (!response.ok) {
        const { message, data } = await parseErrorDetail(response);
        let errorMessage = message;

        if (!errorMessage) {
          if (response.status === 400) {
            errorMessage = 'Bad request. Please verify your input.';
          } else if (response.status === 403) {
            errorMessage = 'You are not authorized to perform this action.';
          } else if (response.status === 404) {
            errorMessage = 'Requested resource was not found.';
          } else if (response.status === 413) {
            errorMessage = 'File is too large. Maximum size is 5 MB.';
          } else if (response.status === 429) {
            errorMessage = 'Too many requests. Please try again shortly.';
          } else if (response.status >= 500) {
            errorMessage = 'Something went wrong on the server.';
          } else {
            errorMessage = 'An unexpected error occurred.';
          }
        }

        throw new ApiError(errorMessage, response.status, data);
      }

      const data = await response.json();
      if (cacheable) {
        getCache.set(endpoint, { data, ts: Date.now() });
      }
      return data;
    } catch (error) {
      if (error instanceof ApiError) {
        throw error;
      }
      throw new ApiError('Network error. Unable to connect to server.', 0);
    } finally {
      updateInFlight(-1);
      if (cacheable) {
        inFlightGets.delete(endpoint);
      }
    }
  })();

  if (cacheable) {
    inFlightGets.set(endpoint, exec);
  }
  return exec;
}

// Special helper for downloading binary files like PDF
export async function downloadFile(endpoint: string, defaultFilename: string = 'resume.pdf'): Promise<void> {
  const url = `${API_BASE_URL}${endpoint}`;
  const token = getToken();
  const headers: Record<string, string> = {};

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  updateInFlight(1);
  try {
    let response = await fetch(url, { headers, credentials: 'include' });
    if (response.status === 401) {
      const refreshed = await trySilentRefresh();
      if (refreshed) {
        response = await fetch(url, { headers, credentials: 'include' });
      }
    }

    if (response.status === 401) {
      handleUnauthorized();
      throw new ApiError('Your session has expired. Please log in again.', 401);
    }

    if (!response.ok) {
      throw new ApiError('Failed to download file.', response.status);
    }

    const blob = await response.blob();
    const downloadUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.setAttribute('download', defaultFilename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(downloadUrl);
  } finally {
    updateInFlight(-1);
  }
}

// Fetch a protected PDF as an object URL, reusing the 401 session-expiry handler
export async function fetchBlobUrl(endpoint: string, errorMessage: string = 'Could not load file preview.'): Promise<string> {
  const token = getToken();
  updateInFlight(1);
  try {
    let response = await fetch(`${API_BASE_URL}${endpoint}`, {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (response.status === 401) {
      const refreshed = await trySilentRefresh();
      if (refreshed) {
        response = await fetch(`${API_BASE_URL}${endpoint}`, {
          credentials: 'include',
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
      }
    }

    if (response.status === 401) {
      handleUnauthorized();
      throw new ApiError('Your session has expired. Please log in again.', 401);
    }

    if (!response.ok) {
      throw new ApiError(errorMessage, response.status);
    }

    const blob = await response.blob();
    return URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
  } finally {
    updateInFlight(-1);
  }
}
