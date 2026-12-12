import type { ApiError as ApiErrorBody, ErrorCode } from './shared';

export type ClientErrorCode = ErrorCode | 'NETWORK_ERROR';

/** Every failed request throws this, whether the server sent { error } or never answered. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ClientErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function errorMessage(err: unknown): string {
  return err instanceof ApiError ? err.message : 'Something went wrong. Please try again.';
}

let onUnauthorized: (() => void) | null = null;

/** AuthContext registers this. It must only update state, never navigate (see AuthContext). */
export function setUnauthorizedHandler(handler: (() => void) | null): void {
  onUnauthorized = handler;
}

interface RequestOptions {
  /** A 401 is an expected answer here (/auth/me, /auth/login): don't fire the global handler. */
  expect401?: boolean;
}

function isErrorBody(data: unknown): data is ApiErrorBody {
  if (typeof data !== 'object' || data === null || !('error' in data)) return false;
  const { error } = data;
  return typeof error === 'object' && error !== null && 'code' in error && 'message' in error;
}

async function request<T>(method: string, path: string, body: unknown, opts: RequestOptions = {}): Promise<T> {
  let res: Response;
  try {
    // FormData goes as-is so the browser sets the multipart boundary; everything else is JSON.
    const isForm = body instanceof FormData;
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers:
        body === undefined || isForm
          ? { Accept: 'application/json' }
          : { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', "Can't reach the server. Check your connection and try again.");
  }

  // 204 No Content: callers of these endpoints use Promise<void>.
  if (res.status === 204) return undefined as T;

  const data: unknown = await res.json().catch(() => null);
  if (res.ok && data !== null) {
    // Trusted: response shapes come from the shared server types.
    return data as T;
  }
  if (res.status === 401 && !opts.expect401) onUnauthorized?.();
  if (isErrorBody(data)) throw new ApiError(res.status, data.error.code, data.error.message);
  throw new ApiError(res.status, 'NETWORK_ERROR', `Unexpected response from the server (${res.status}).`);
}

export const api = {
  get: <T>(path: string, opts?: RequestOptions) => request<T>('GET', path, undefined, opts),
  post: <T>(path: string, body?: unknown, opts?: RequestOptions) => request<T>('POST', path, body ?? {}, opts),
  patch: <T>(path: string, body: unknown, opts?: RequestOptions) => request<T>('PATCH', path, body, opts),
  delete: (path: string, opts?: RequestOptions) => request<void>('DELETE', path, undefined, opts),
  upload: <T>(path: string, form: FormData, opts?: RequestOptions) => request<T>('POST', path, form, opts),
};
