/**
 * The contract between the Applycator apps (web, iOS, Android) and the backend.
 *
 * This file has no dependencies on purpose: both `app/` and `server/` import it directly,
 * so a change here shows up as a type error on whichever side was not updated.
 */

export const API_PREFIX = '/v1';

/** Local tables that are synced. Everything else in the local database stays on the device. */
export const SYNC_COLLECTIONS = [
  'companies',
  'applications',
  'requirements',
  'submitItems',
  'versions',
  'interviews',
  'contacts',
  'tasks',
  'notes',
  'resources',
  'events',
  'entries',
  'documents',
  'answers',
  'inbox',
  'settings',
] as const;
export type SyncCollection = (typeof SYNC_COLLECTIONS)[number];

/** Collections whose records can carry one file (stored separately from the record). */
export const BLOB_COLLECTIONS = ['documents', 'resources'] as const;
export type BlobCollection = (typeof BLOB_COLLECTIONS)[number];

/** Record ids and blob ids: UUIDs or short keys. Never used as a path without this check. */
export const RECORD_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/;

export const LIMITS = {
  /** Changes per push request. */
  pushBatch: 200,
  /** Serialized size of one record. */
  recordBytes: 1_500_000,
  /** Changes per pull page. */
  pullPage: 500,
  /** Longest time a pull may wait for new changes. */
  pullWaitSeconds: 25,
} as const;

// ---------------------------------------------------------------------------------------------
// Errors
// ---------------------------------------------------------------------------------------------

export type ApiErrorCode =
  | 'invalid_request'
  | 'invalid_credentials'
  | 'invalid_code'
  | 'email_not_verified'
  | 'account_disabled'
  | 'account_locked'
  | 'registration_closed'
  | 'weak_password'
  | 'unauthorized'
  | 'session_expired'
  | 'reauth_required'
  | 'forbidden'
  | 'not_found'
  | 'conflict'
  | 'payload_too_large'
  | 'quota_exceeded'
  | 'rate_limited'
  | 'google_not_configured'
  | 'google_failed'
  | 'internal';

export interface ApiErrorBody {
  error: {
    code: ApiErrorCode;
    message: string;
    /** Seconds until the request may be retried (rate limits, lockouts). */
    retryAfter?: number;
    /** Per-field problems for `invalid_request`. */
    fields?: Record<string, string>;
    /** With `email_not_verified`: send this back with the emailed code (see SignUpResponse). */
    pending?: string;
  };
}

/**
 * The answer to a sign-up, the same whether or not the address already had an account.
 * `pending` belongs to this sign-up: the device keeps it and sends it with the emailed code,
 * so that a code can only confirm the sign-up made on the device that enters it.
 */
export interface SignUpResponse {
  status: 'verification_required';
  pending: string;
}

// ---------------------------------------------------------------------------------------------
// Server info
// ---------------------------------------------------------------------------------------------

export interface ServerInfo {
  name: 'applycator';
  apiVersion: 1;
  signup: 'open' | 'allowlist' | 'closed';
  google: { enabled: boolean };
  password: { minLength: number };
  legal: { termsVersion: string };
  limits: { blobBytes: number };
  /** Only on a test server: emails are not sent and can be read at /dev/outbox instead. */
  devMailbox: boolean;
}

// ---------------------------------------------------------------------------------------------
// Accounts and sessions
// ---------------------------------------------------------------------------------------------

export type Platform = 'web' | 'ios' | 'android';

/** How the long-lived refresh token is held: an HttpOnly cookie (browsers) or the OS keychain (apps). */
export type TokenTransport = 'cookie' | 'body';

export interface DeviceInfo {
  /** Random id created once per install / browser profile. */
  deviceId: string;
  /** Human-readable, e.g. "iPhone" or "Chrome on macOS". */
  name: string;
  platform: Platform;
  appVersion?: string;
}

export interface AccountUser {
  id: string;
  email: string;
  emailVerified: boolean;
  name: string;
  hasPassword: boolean;
  google: { linked: boolean; email?: string };
  createdAt: string;
  /**
   * The language for emails and server messages: one of shared/i18n/locales.ts. Set from the
   * request's Accept-Language at sign-up, and by the app (PATCH /v1/account) when it changes.
   */
  locale: string;
}

export interface AuthResponse {
  user: AccountUser;
  sessionId: string;
  accessToken: string;
  /** Lifetime of the access token in seconds. */
  expiresIn: number;
  /** Only with the `body` transport. With `cookie` it is set as an HttpOnly cookie instead. */
  refreshToken?: string;
  /** True when this sign-in created the account (Google sign-up). */
  isNewUser?: boolean;
}

export interface SignupRequest {
  email: string;
  password: string;
  name?: string;
  acceptTerms: true;
}

export interface VerifyEmailRequest {
  email: string;
  code: string;
  device: DeviceInfo;
  transport: TokenTransport;
}

export interface LoginRequest {
  email: string;
  password: string;
  device: DeviceInfo;
  transport: TokenTransport;
}

export interface ExchangeRequest {
  ticket: string;
  /** The random value whose SHA-256 was sent as `challenge` when the sign-in started. */
  verifier: string;
  device: DeviceInfo;
  transport: TokenTransport;
}

export interface SessionInfo {
  id: string;
  current: boolean;
  deviceName: string;
  platform: Platform | 'unknown';
  authMethod: 'password' | 'google' | 'email_code';
  createdAt: string;
  lastUsedAt: string;
  ip?: string;
}

export interface ActivityEvent {
  at: string;
  event: string;
  ip?: string;
  device?: string;
  detail?: Record<string, unknown>;
}

// ---------------------------------------------------------------------------------------------
// Sync
// ---------------------------------------------------------------------------------------------

export type RecordData = Record<string, unknown>;

export interface PushPut {
  op: 'put';
  collection: SyncCollection;
  id: string;
  /** Server version of this record the device last saw (0 = never). */
  base: number;
  /**
   * Top-level fields the device changed since `base`.
   * `null` = the whole record (new record). `[]` = nothing: create it only if the server has none.
   */
  fields: string[] | null;
  data: RecordData;
}

export interface PushDelete {
  op: 'delete';
  collection: SyncCollection;
  id: string;
  base: number;
}

export type PushChange = PushPut | PushDelete;

export interface PushRequest {
  deviceId: string;
  changes: PushChange[];
}

export interface FieldConflict {
  field: string;
  /** The value another device had saved, which this push replaced. */
  theirs: unknown;
}

export interface PushResult {
  collection: SyncCollection;
  id: string;
  /**
   * ok: stored as sent. merged: combined with changes from another device (`data` is the result).
   * deleted: the record was deleted elsewhere; the device should drop it.
   * rejected: not stored (`error` says why); the device keeps its copy and does not retry as is.
   */
  status: 'ok' | 'merged' | 'deleted' | 'rejected';
  seq: number;
  data?: RecordData;
  conflicts?: FieldConflict[];
  error?: string;
}

export interface PushResponse {
  epoch: string;
  head: number;
  results: PushResult[];
}

export interface PullChange {
  collection: SyncCollection;
  id: string;
  seq: number;
  deleted: boolean;
  data?: RecordData;
}

export interface PullResponse {
  /** Changes when the server-side data set was replaced (restore); the device then re-uploads. */
  epoch: string;
  /** Highest version the server holds for this account. */
  head: number;
  changes: PullChange[];
  /** Cursor for the next pull. */
  next: number;
  more: boolean;
  /** The device was away so long that deletions may have been forgotten: reconcile from a full pull. */
  reset: boolean;
}

/** Metadata kept in a synced record in place of its file. */
export interface BlobRef {
  size: number;
  type: string;
}

/** Field name used for `BlobRef` inside synced `documents` / `resources` records. */
export const BLOB_REF_FIELD = '_file';
