/**
 * Application error taxonomy.
 *
 * Every error that reaches a client passes through here, which is what keeps
 * stack traces, SQL text and provider details out of responses (PRD section 21).
 */

export const ERROR_CODES = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  UNAUTHENTICATED: 'UNAUTHENTICATED',
  FORBIDDEN: 'FORBIDDEN',
  NOT_FOUND: 'NOT_FOUND',
  CONFLICT: 'CONFLICT',
  RATE_LIMITED: 'RATE_LIMITED',
  PAYLOAD_TOO_LARGE: 'PAYLOAD_TOO_LARGE',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',

  // Content-rights gates (Content Rights Policy section 6)
  CONTENT_NOT_AVAILABLE: 'CONTENT_NOT_AVAILABLE',
  DOWNLOAD_NOT_AUTHORIZED: 'DOWNLOAD_NOT_AUTHORIZED',
  CONTENT_WITHDRAWN: 'CONTENT_WITHDRAWN',

  // AI error codes (API spec section 12)
  AI_NOT_CONFIGURED: 'AI_NOT_CONFIGURED',
  AI_RATE_LIMITED: 'AI_RATE_LIMITED',
  AI_PROVIDER_TIMEOUT: 'AI_PROVIDER_TIMEOUT',
  AI_PROVIDER_UNAVAILABLE: 'AI_PROVIDER_UNAVAILABLE',
  AI_INVALID_OUTPUT: 'AI_INVALID_OUTPUT',
  AI_CONTEXT_UNAVAILABLE: 'AI_CONTEXT_UNAVAILABLE',
  AI_QUOTA_EXCEEDED: 'AI_QUOTA_EXCEEDED',
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

export interface ErrorDetail {
  field: string;
  message: string;
}

/**
 * An error whose message is safe to show a student. Anything thrown that is not
 * an AppError is reported as a generic INTERNAL_ERROR.
 */
export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly details: ErrorDetail[];
  /** Extra context for server logs only — never serialised to the client. */
  readonly internal?: string;
  readonly retryAfterSeconds?: number;

  constructor(params: {
    code: ErrorCode;
    message: string;
    status: number;
    details?: ErrorDetail[];
    internal?: string;
    retryAfterSeconds?: number;
  }) {
    super(params.message);
    this.name = 'AppError';
    this.code = params.code;
    this.status = params.status;
    this.details = params.details ?? [];
    this.internal = params.internal;
    this.retryAfterSeconds = params.retryAfterSeconds;
  }
}

export const badRequest = (message: string, details: ErrorDetail[] = []) =>
  new AppError({ code: ERROR_CODES.VALIDATION_ERROR, message, status: 400, details });

export const unauthenticated = (message = 'Please sign in to continue.') =>
  new AppError({ code: ERROR_CODES.UNAUTHENTICATED, message, status: 401 });

export const forbidden = (message = 'You do not have access to this resource.') =>
  new AppError({ code: ERROR_CODES.FORBIDDEN, message, status: 403 });

export const notFound = (message = 'We could not find what you were looking for.') =>
  new AppError({ code: ERROR_CODES.NOT_FOUND, message, status: 404 });

export const conflict = (message: string) =>
  new AppError({ code: ERROR_CODES.CONFLICT, message, status: 409 });

export const rateLimited = (message: string, retryAfterSeconds: number) =>
  new AppError({
    code: ERROR_CODES.RATE_LIMITED,
    message,
    status: 429,
    retryAfterSeconds,
  });

export const serviceUnavailable = (message: string, internal?: string) =>
  new AppError({ code: ERROR_CODES.SERVICE_UNAVAILABLE, message, status: 503, internal });

export const internalError = (internal?: string) =>
  new AppError({
    code: ERROR_CODES.INTERNAL_ERROR,
    message: 'Something went wrong on our side. Please try again.',
    status: 500,
    internal,
  });
