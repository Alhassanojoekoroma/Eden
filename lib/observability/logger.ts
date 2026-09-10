import 'server-only';

/**
 * Structured logging.
 *
 * The application already correlates requests with an id; what was missing was a
 * shape a log aggregator can actually parse. Every record is a single line of
 * JSON in production, and a readable line in development where a human is the
 * only consumer.
 *
 * Deliberately dependency-free: one small module beats pulling a logging
 * framework into a project whose whole logging need is five call sites.
 *
 * The same rule as the audit trail applies here — never log message content,
 * credentials, tokens or anything identifying a student beyond their id. A log
 * pipeline is not a place to accumulate what children typed.
 */

type Level = 'info' | 'warn' | 'error';

export interface LogFields {
  /** Correlates with the x-request-id header returned to the caller. */
  requestId?: string;
  userId?: string;
  [key: string]: unknown;
}

function serialiseError(error: unknown): Record<string, unknown> {
  if (error instanceof Error) {
    return {
      errorName: error.name,
      errorMessage: error.message,
      // Stacks are useful to an operator and reveal nothing about a student.
      stack: error.stack,
    };
  }
  return { errorMessage: String(error) };
}

function emit(level: Level, event: string, fields: LogFields = {}): void {
  const record = {
    ts: new Date().toISOString(),
    level,
    event,
    ...fields,
  };

  const line =
    process.env.NODE_ENV === 'production'
      ? JSON.stringify(record)
      : `[${level}] ${event} ${Object.keys(fields).length > 0 ? JSON.stringify(fields) : ''}`;

  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.info(line);
}

export const log = {
  info: (event: string, fields?: LogFields) => emit('info', event, fields),
  warn: (event: string, fields?: LogFields) => emit('warn', event, fields),
  error: (event: string, error?: unknown, fields?: LogFields) =>
    emit('error', event, { ...fields, ...(error === undefined ? {} : serialiseError(error)) }),
};
