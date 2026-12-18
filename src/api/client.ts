import type { APIErrorPayload } from '../types/api';
import { generateId, generateIdempotencyKey } from '../utils/format';

export const HOST_SERVER = import.meta.env.VITE_API_HOST || 'http://192.168.93.72:8000';
export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ||
  (import.meta.env.DEV ? '/api/v1' : `${HOST_SERVER.replace(/\/$/, '')}/api/v1`);

let csrfTokenCache: string | null = null;

export function setCsrfToken(token: string | null) {
  csrfTokenCache = token;
}

export function getStoredCsrfToken(): string | null {
  return csrfTokenCache;
}

export class ApiError extends Error {
  status: number;
  code: string;
  fieldErrors: Record<string, unknown>;
  requestId: string;

  constructor(
    status: number,
    payload: Partial<APIErrorPayload> & { message?: string }
  ) {
    super(payload.message || `Request failed (${status})`);
    this.name = 'ApiError';
    this.status = status;
    this.code = payload.code || 'http_error';
    this.fieldErrors = payload.field_errors || {};
    this.requestId = payload.request_id || '';
  }
}

export async function ensureCsrfToken(force = false): Promise<string> {
  if (csrfTokenCache && !force) {
    return csrfTokenCache;
  }
  const reqId = `csrf.${generateId().slice(0, 12)}`;
  const res = await fetch(`${API_BASE_URL}/auth/csrf`, {
    method: 'GET',
    credentials: 'include',
    headers: {
      'X-Request-Id': reqId,
    },
  });
  if (!res.ok) {
    throw new ApiError(res.status, {
      code: 'csrf_init_failed',
      message: 'Unable to initialize CSRF protection with host server.',
      request_id: res.headers.get('X-Request-Id') || reqId,
    });
  }
  const data = (await res.json()) as { csrf_token: string };
  csrfTokenCache = data.csrf_token;
  return data.csrf_token;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  formData?: FormData;
  idempotencyKey?: string;
  ifMatchVersion?: number | string;
  signal?: AbortSignal;
  skipCsrf?: boolean;
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {}
): Promise<{ data: T; status: number; etag: string | null; requestId: string | null }> {
  const method = options.method || 'GET';
  const isUnsafe = method !== 'GET';
  const isTenantMutation = isUnsafe && path.startsWith('/orgs/') && path !== '/orgs';
  const requestId = `ui.${generateId().slice(0, 16)}`;

  const headers: Record<string, string> = {
    'X-Request-Id': requestId,
  };

  if (isUnsafe && !options.skipCsrf) {
    const token = await ensureCsrfToken();
    headers['X-CSRFToken'] = token;
  }

  if (isTenantMutation) {
    headers['Idempotency-Key'] = options.idempotencyKey || generateIdempotencyKey('ui');
  }

  if (options.ifMatchVersion !== undefined && options.ifMatchVersion !== null) {
    const raw = String(options.ifMatchVersion).replace(/"/g, '');
    headers['If-Match'] = `"${raw}"`;
  }

  let body: BodyInit | undefined;
  if (options.formData) {
    body = options.formData;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method,
    credentials: 'include',
    headers,
    body,
    signal: options.signal,
  });

  const respReqId = res.headers.get('X-Request-Id') || requestId;
  const etag = res.headers.get('ETag');

  if (!res.ok) {
    let errPayload: Partial<APIErrorPayload> = {};
    try {
      errPayload = (await res.json()) as Partial<APIErrorPayload>;
    } catch {
      errPayload = {
        code: 'network_or_parse_error',
        message: res.statusText || `HTTP ${res.status}`,
      };
    }
    throw new ApiError(res.status, {
      ...errPayload,
      request_id: errPayload.request_id || respReqId,
    });
  }

  const data = (await res.json()) as T;
  return { data, status: res.status, etag, requestId: respReqId };
}

export async function apiGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  const { data } = await apiRequest<T>(path, { method: 'GET', signal });
  return data;
}

export async function apiPost<T>(
  path: string,
  body?: unknown,
  opts: Omit<RequestOptions, 'method' | 'body'> = {}
): Promise<T> {
  const { data } = await apiRequest<T>(path, { ...opts, method: 'POST', body });
  return data;
}

export async function apiPut<T>(
  path: string,
  body?: unknown,
  opts: Omit<RequestOptions, 'method' | 'body'> = {}
): Promise<T> {
  const { data } = await apiRequest<T>(path, { ...opts, method: 'PUT', body });
  return data;
}

export async function downloadProtectedFile(path: string, fallbackName: string) {
  const requestId = `dl.${generateId().slice(0, 12)}`;
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: 'GET',
    credentials: 'include',
    headers: { 'X-Request-Id': requestId },
  });

  if (!res.ok) {
    let errPayload: Partial<APIErrorPayload> = {};
    try {
      errPayload = (await res.json()) as Partial<APIErrorPayload>;
    } catch {
      errPayload = { message: `Download failed (${res.status})` };
    }
    throw new ApiError(res.status, {
      ...errPayload,
      request_id: errPayload.request_id || res.headers.get('X-Request-Id') || requestId,
    });
  }

  const blob = await res.blob();
  const disposition = res.headers.get('Content-Disposition') || '';
  const match = /filename\*?=(?:UTF-8'')?["']?([^"';\n]+)["']?/i.exec(disposition);
  const filename = match?.[1] ? decodeURIComponent(match[1]) : fallbackName;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
