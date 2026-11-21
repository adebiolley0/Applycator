import type { ApiErrorCode } from '../../shared/protocol.ts';

/** An error that is safe to show to the client. Anything else becomes a generic 500. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly retryAfter?: number;
  readonly fields?: Record<string, string>;

  constructor(status: number, code: ApiErrorCode, message: string, extra: { retryAfter?: number; fields?: Record<string, string> } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.retryAfter = extra.retryAfter;
    this.fields = extra.fields;
  }
}

export const badRequest = (message: string, fields?: Record<string, string>) => new ApiError(400, 'invalid_request', message, { fields });
export const unauthorized = (message = 'Sign in to continue.') => new ApiError(401, 'unauthorized', message);
export const forbidden = (message = 'Not allowed.') => new ApiError(403, 'forbidden', message);
export const notFound = (message = 'Not found.') => new ApiError(404, 'not_found', message);
