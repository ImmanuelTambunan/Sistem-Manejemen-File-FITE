const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080";

// IN-MEMORY TOKEN STORAGE (NO LOCALSTORAGE FOR XSS DEFENSE)
let inMemoryAccessToken: string | null = null;
let onUnauthorizedCallback: (() => void) | null = null;

export function setAccessToken(token: string | null) {
  inMemoryAccessToken = token;
}

export function getAccessToken(): string | null {
  return inMemoryAccessToken;
}

export function setOnUnauthorized(cb: () => void) {
  onUnauthorizedCallback = cb;
}

export function getApiUrl(path: string): string {
  if (path.startsWith("http://") || path.startsWith("https://")) {
    return path;
  }
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  // If path doesn't start with /api/v1 and doesn't start with /healthz, prefix with /api/v1
  if (!cleanPath.startsWith("/api/v1") && !cleanPath.startsWith("/healthz") && !cleanPath.startsWith("/readyz")) {
    return `${API_BASE_URL}/api/v1${cleanPath}`;
  }
  return `${API_BASE_URL}${cleanPath}`;
}

let isRefreshing = false;
let refreshSubscribers: ((token: string | null) => void)[] = [];

function subscribeTokenRefresh(cb: (token: string | null) => void) {
  refreshSubscribers.push(cb);
}

function onRefreshed(token: string | null) {
  refreshSubscribers.forEach((cb) => cb(token));
  refreshSubscribers = [];
}

let refreshInFlight: Promise<string | null> | null = null;

/**
 * Menukar cookie refresh dengan access token baru. Panggilan yang bersamaan
 * (mis. efek React StrictMode atau beberapa respons 401 sekaligus) berbagi satu
 * permintaan, karena backend merotasi refresh token dan menganggap pemakaian
 * ulang token lama sebagai pencurian sesi lalu mencabut sesi.
 */
export function refreshAccessToken(): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = doRefresh().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

async function doRefresh(): Promise<string | null> {
  try {
    const res = await fetch(getApiUrl("/auth/refresh"), {
      method: "POST",
      credentials: "include", // sends httpOnly refresh_token cookie
      headers: {
        Accept: "application/json",
      },
    });

    if (!res.ok) {
      setAccessToken(null);
      if (onUnauthorizedCallback) onUnauthorizedCallback();
      return null;
    }

    const json = await res.json();
    const token = json.data?.access_token || null;
    setAccessToken(token);
    return token;
  } catch {
    setAccessToken(null);
    if (onUnauthorizedCallback) onUnauthorizedCallback();
    return null;
  }
}

export interface ApiFetchOptions extends RequestInit {
  skipAuth?: boolean;
}

export async function apiFetch<T = any>(
  endpoint: string,
  options: ApiFetchOptions = {}
): Promise<{ success: boolean; message: string; data: T; meta?: any; code?: string; errors?: any }> {
  const url = getApiUrl(endpoint);
  const headers = new Headers(options.headers || {});

  if (!options.skipAuth && inMemoryAccessToken) {
    headers.set("Authorization", `Bearer ${inMemoryAccessToken}`);
  }
  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }

  // If body is not FormData and not already Content-Type set, default to application/json
  if (options.body && !(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let res = await fetch(url, {
    ...options,
    headers,
    credentials: "include",
  });

  // Handle 401 with Token Refresh & Single Retry
  if (res.status === 401 && !options.skipAuth && !endpoint.includes("/auth/login") && !endpoint.includes("/auth/refresh")) {
    if (!isRefreshing) {
      isRefreshing = true;
      const newToken = await refreshAccessToken();
      isRefreshing = false;
      onRefreshed(newToken);

      if (newToken) {
        headers.set("Authorization", `Bearer ${newToken}`);
        res = await fetch(url, { ...options, headers, credentials: "include" });
      }
    } else {
      // Wait for refresh to complete
      const retryToken = await new Promise<string | null>((resolve) => {
        subscribeTokenRefresh((token) => resolve(token));
      });
      if (retryToken) {
        headers.set("Authorization", `Bearer ${retryToken}`);
        res = await fetch(url, { ...options, headers, credentials: "include" });
      }
    }
  }

  const contentType = res.headers.get("Content-Type") || "";
  let body: any = null;
  if (contentType.includes("application/json")) {
    body = await res.json();
  } else {
    body = await res.text();
  }

  if (!res.ok) {
    const error: any = new Error(body?.message || "Terjadi kesalahan pada permintaan.");
    error.status = res.status;
    error.code = body?.code;
    error.errors = body?.errors;
    error.retryAfter = res.headers.get("Retry-After");
    error.data = body;
    throw error;
  }

  return body;
}

type ApiEnvelope<T> = { success: boolean; message: string; data: T; meta?: any; code?: string; errors?: any };

function xhrUpload<T>(
  url: string,
  formData: FormData,
  token: string | null,
  onProgress?: (percent: number, loaded: number, total: number) => void,
  signal?: AbortSignal,
): Promise<{ status: number; body: any }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.withCredentials = true;
    xhr.setRequestHeader("Accept", "application/json");
    if (token) xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) {
        onProgress(Math.round((e.loaded / e.total) * 100), e.loaded, e.total);
      }
    };
    xhr.onload = () => {
      let body: any = xhr.responseText;
      try {
        body = JSON.parse(xhr.responseText);
      } catch {
        // bukan JSON
      }
      resolve({ status: xhr.status, body });
    };
    xhr.onerror = () => reject(Object.assign(new Error("Koneksi ke server terputus saat mengunggah."), { status: 0 }));
    xhr.onabort = () => reject(Object.assign(new Error("Unggahan dibatalkan."), { status: 0, aborted: true }));
    if (signal) {
      if (signal.aborted) xhr.abort();
      signal.addEventListener("abort", () => xhr.abort(), { once: true });
    }
    xhr.send(formData);
  });
}

/**
 * Unggah multipart dengan progres real-time (XMLHttpRequest, karena fetch belum
 * menyediakan progres unggah). Token kedaluwarsa disegarkan sekali lalu diulang.
 */
export async function uploadWithProgress<T = any>(
  endpoint: string,
  formData: FormData,
  onProgress?: (percent: number, loaded: number, total: number) => void,
  signal?: AbortSignal,
): Promise<ApiEnvelope<T>> {
  const url = getApiUrl(endpoint);
  let res = await xhrUpload<T>(url, formData, inMemoryAccessToken, onProgress, signal);
  if (res.status === 401) {
    const token = await refreshAccessToken();
    if (token) {
      onProgress?.(0, 0, 0);
      res = await xhrUpload<T>(url, formData, token, onProgress, signal);
    }
  }
  if (res.status < 200 || res.status >= 300) {
    const body = res.body;
    const error: any = new Error(body?.message || "Gagal mengunggah berkas.");
    error.status = res.status;
    error.code = body?.code;
    error.errors = body?.errors;
    error.data = body;
    throw error;
  }
  return res.body as ApiEnvelope<T>;
}

// Convenient API Client Wrapper
export const api = {
  get: <T = any>(endpoint: string, options?: ApiFetchOptions) =>
    apiFetch<T>(endpoint, { method: "GET", ...options }),

  post: <T = any>(endpoint: string, body?: any, options?: ApiFetchOptions) =>
    apiFetch<T>(endpoint, {
      method: "POST",
      body: body ? JSON.stringify(body) : undefined,
      ...options,
    }),

  put: <T = any>(endpoint: string, body?: any, options?: ApiFetchOptions) =>
    apiFetch<T>(endpoint, {
      method: "PUT",
      body: body ? JSON.stringify(body) : undefined,
      ...options,
    }),

  patch: <T = any>(endpoint: string, body?: any, options?: ApiFetchOptions) =>
    apiFetch<T>(endpoint, {
      method: "PATCH",
      body: body ? JSON.stringify(body) : undefined,
      ...options,
    }),

  delete: <T = any>(endpoint: string, options?: ApiFetchOptions) =>
    apiFetch<T>(endpoint, { method: "DELETE", ...options }),

  postForm: <T = any>(endpoint: string, formData: FormData, options?: ApiFetchOptions) =>
    apiFetch<T>(endpoint, {
      method: "POST",
      body: formData,
      ...options,
    }),

  downloadBlob: async (endpoint: string): Promise<Blob> => {
    const url = getApiUrl(endpoint);
    const doFetch = (token: string | null) => {
      const headers = new Headers();
      if (token) headers.set("Authorization", `Bearer ${token}`);
      return fetch(url, { method: "GET", headers, credentials: "include" });
    };
    let res = await doFetch(inMemoryAccessToken);
    if (res.status === 401) {
      const token = await refreshAccessToken();
      if (token) res = await doFetch(token);
    }
    if (!res.ok) {
      throw new Error(`Gagal mengunduh berkas (Status: ${res.status})`);
    }
    return res.blob();
  },
};
