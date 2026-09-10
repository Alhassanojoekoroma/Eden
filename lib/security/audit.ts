import 'server-only';
import { prisma } from '@/lib/db/prisma';
import { log } from '@/lib/observability/logger';

/**
 * Security / content audit trail (Threat Model section 3, Content Ingestion spec
 * section 11). Deliberately records a hashed client hint rather than an IP, and
 * never records request bodies or AI message content.
 */

export const AUDIT = {
  AUTH_REGISTERED: 'AUTH_REGISTERED',
  AUTH_LOGIN_SUCCEEDED: 'AUTH_LOGIN_SUCCEEDED',
  AUTH_LOGIN_FAILED: 'AUTH_LOGIN_FAILED',
  AUTH_LOGGED_OUT: 'AUTH_LOGGED_OUT',
  AUTH_PASSWORD_RESET_REQUESTED: 'AUTH_PASSWORD_RESET_REQUESTED',
  AUTH_PASSWORD_RESET_COMPLETED: 'AUTH_PASSWORD_RESET_COMPLETED',
  AUTH_EMAIL_VERIFIED: 'AUTH_EMAIL_VERIFIED',
  ACCOUNT_DELETED: 'ACCOUNT_DELETED',
  PAPER_ACCESS_GRANTED: 'PAPER_ACCESS_GRANTED',
  PAPER_ACCESS_DENIED: 'PAPER_ACCESS_DENIED',
  PAPER_DOWNLOAD_DENIED: 'PAPER_DOWNLOAD_DENIED',
  RATE_LIMIT_TRIPPED: 'RATE_LIMIT_TRIPPED',
  AI_REQUEST_BLOCKED: 'AI_REQUEST_BLOCKED',
} as const;

export type AuditEventType = (typeof AUDIT)[keyof typeof AUDIT];

export async function recordAudit(params: {
  eventType: AuditEventType;
  actorId?: string | null;
  actorHint?: string | null;
  targetType?: string | null;
  targetId?: string | null;
  detail?: Record<string, string | number | boolean | null>;
}): Promise<void> {
  try {
    await prisma.auditEvent.create({
      data: {
        eventType: params.eventType,
        actorId: params.actorId ?? null,
        actorHint: params.actorHint ?? null,
        targetType: params.targetType ?? null,
        targetId: params.targetId ?? null,
        detail: params.detail ?? undefined,
      },
    });
  } catch (error) {
    // Auditing must never break the user-facing request.
    log.error('audit.write_failed', error, { eventType: params.eventType });
  }
}
