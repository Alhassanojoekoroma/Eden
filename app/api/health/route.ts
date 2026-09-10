import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';
import { log } from '@/lib/observability/logger';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/health — liveness and database readiness.
 *
 * Deliberately unauthenticated, because the things that call it (a load
 * balancer, an uptime monitor, a container orchestrator) have no session. That
 * makes it a public surface, so the response says only whether the service can
 * serve traffic. No version, no environment, no error text, no schema detail —
 * an unauthenticated endpoint is not the place to describe the inside of the
 * system to whoever asks.
 *
 * Prompted by a real incident: the database died, every page returned 500, and
 * nothing anywhere noticed.
 */
export async function GET() {
  const startedAt = Date.now();

  try {
    await prisma.$queryRaw`SELECT 1`;

    return NextResponse.json(
      { status: 'ok', database: 'up', latencyMs: Date.now() - startedAt },
      { status: 200, headers: { 'cache-control': 'no-store' } },
    );
  } catch (error) {
    // Logged in full server-side; the caller learns only that it is down.
    log.error('health.database_unreachable', error, { latencyMs: Date.now() - startedAt });

    return NextResponse.json(
      { status: 'degraded', database: 'down' },
      { status: 503, headers: { 'cache-control': 'no-store' } },
    );
  }
}
