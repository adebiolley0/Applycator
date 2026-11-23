import type { ApiErrorCode } from '../../shared/protocol.ts';
import { render, t, type Locale, type MessageKey, type Params, type Text } from './i18n/index.ts';

/**
 * What a field problem says: a catalog message, or text that writes itself in a language
 * (validation messages from zod, which has its own translations).
 */
export type FieldText = Text | ((locale: Locale) => string);

export const renderField = (locale: Locale, field: FieldText) => (typeof field === 'function' ? field(locale) : render(locale, field));

/**
 * An error that is safe to show to the client. Anything else becomes a generic 500.
 * It carries a message key, not text: the error handler writes it in the request's language.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly key: MessageKey;
  readonly params?: Params;
  readonly retryAfter?: number;
  readonly fields?: Record<string, FieldText>;
  /** With `email_not_verified`: what the device needs to send back with the emailed code. */
  readonly pending?: string;

  constructor(
    status: number,
    code: ApiErrorCode,
    key: MessageKey,
    extra: { params?: Params; retryAfter?: number; fields?: Record<string, FieldText>; pending?: string } = {},
  ) {
    // The English text, for logs.
    super(t('en', key, extra.params));
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.key = key;
    this.params = extra.params;
    this.retryAfter = extra.retryAfter;
    this.fields = extra.fields;
    this.pending = extra.pending;
  }

  messageIn(locale: Locale): string {
    return t(locale, this.key, this.params);
  }

  fieldsIn(locale: Locale): Record<string, string> | undefined {
    if (!this.fields) return undefined;
    return Object.fromEntries(Object.entries(this.fields).map(([name, field]) => [name, renderField(locale, field)]));
  }
}

export const badRequest = (key: MessageKey, fields?: Record<string, FieldText>) => new ApiError(400, 'invalid_request', key, { fields });
export const unauthorized = (key: MessageKey = 'error.signInToContinue') => new ApiError(401, 'unauthorized', key);
export const forbidden = (key: MessageKey = 'error.notAllowed') => new ApiError(403, 'forbidden', key);
export const notFound = (key: MessageKey = 'error.notFound') => new ApiError(404, 'not_found', key);
