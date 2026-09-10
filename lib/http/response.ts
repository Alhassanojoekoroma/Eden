import 'server-only';
import { NextResponse } from 'next/server';
import { ZodError, type ZodType, type ZodTypeDef } from 'zod';
import { AppError, ERROR_CODES, badRequest, internalError, type ErrorDetail } from './errors';
import { log } from '@/lib/observability/logger';

/**
 * Response envelope from API spec section 2:
 *   success: { data, meta: { requestId } }
 *   error:   { error: { code, message, details }, meta: { requestId } }
 */

export interface Meta {
  requestId: string;
  [key: string]: unknown;
}

export function newRequestId(): string {
  return crypto.randomUUID();
}

export function ok<T>(data: T, meta: Partial<Meta> = {}, init: ResponseInit = {}) {
  return NextResponse.json(
    { data, meta: { requestId: meta.requestId ?? newRequestId(), ...meta } },
    { status: 200, ...init },
  );
}

export function created<T>(data: T, meta: Partial<Meta> = {}) {
  return ok(data, meta, { status: 201 });
}

export function noContent() {
  return new NextResponse(null, { status: 204 });
}

export function fail(error: AppError, requestId = newRequestId()) {
  const headers = new Headers();
  if (error.retryAfterSeconds !== undefined) {
    headers.set('Retry-After', String(error.retryAfterSeconds));
  }

  return NextResponse.json(
    {
      error: {
        code: error.code,
        message: error.message,
        details: error.details,
      },
      meta: { requestId },
    },
    { status: error.status, headers },
  );
}

function zodToDetails(error: ZodError): ErrorDetail[] {
  return error.issues.map((issue) => ({
    field: issue.path.join('.') || '(root)',
    message: issue.message,
  }));
}

/**
 * Wraps a route handler so every thrown error becomes a safe envelope and every
 * response carries a correlation id (API spec section 1).
 */
export function handler<Args extends unknown[]>(
  fn: (...args: Args) => Promise<NextResponse> | NextResponse,
) {
  return async (...args: Args): Promise<NextResponse> => {
    const requestId = newRequestId();
    try {
      const response = await fn(...args);
      if (!response.headers.has('x-request-id')) {
        response.headers.set('x-request-id', requestId);
      }
      return response;
    } catch (error) {
      if (error instanceof ZodError) {
        const appError = badRequest('Please correct the highlighted fields.', zodToDetails(error));
        return withRequestId(fail(appError, requestId), requestId);
      }

      if (error instanceof AppError) {
        if (error.status >= 500 && error.internal) {
          log.error('request.failed', undefined, {
            requestId,
            code: error.code,
            status: error.status,
            detail: error.internal,
          });
        }
        return withRequestId(fail(error, requestId), requestId);
      }

      // Unknown failure: log the detail server-side, return nothing revealing.
      log.error('request.unhandled', error, { requestId });
      return withRequestId(fail(internalError(), requestId), requestId);
    }
  };
}

function withRequestId(response: NextResponse, requestId: string) {
  response.headers.set('x-request-id', requestId);
  return response;
}

/** Parses and validates a JSON body, rejecting oversized or malformed payloads. */
export async function parseJson<T>(
  request: Request,
  schema: ZodType<T, ZodTypeDef, unknown>,
): Promise<T> {
  const contentType = request.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw badRequest('Expected a JSON request body.');
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw badRequest('The request body was not valid JSON.');
  }

  const result = schema.safeParse(raw);
  if (!result.success) {
    throw badRequest('Please correct the highlighted fields.', zodToDetails(result.error));
  }
  return result.data;
}

/** Parses and validates query-string parameters. */
export function parseQuery<T>(request: Request, schema: ZodType<T, ZodTypeDef, unknown>): T {
  const url = new URL(request.url);
  const raw: Record<string, string> = {};
  url.searchParams.forEach((value, key) => {
    raw[key] = value;
  });

  const result = schema.safeParse(raw);
  if (!result.success) {
    throw badRequest('Some filters were not valid.', zodToDetails(result.error));
  }
  return result.data;
}

export { ERROR_CODES };
