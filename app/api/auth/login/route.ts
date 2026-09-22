import type { NextRequest } from 'next/server';
import { loginSchema } from '@/lib/auth/schemas';
import { authenticate } from '@/lib/auth/service';
import { createSession, setSessionCookie } from '@/lib/auth/session';
import { handler, ok, parseJson } from '@/lib/http/response';
import { env } from '@/lib/env';
import { WINDOW, enforceRateLimit } from '@/lib/security/rate-limit';
import { assertSameOrigin, clientHint, ipRateKey } from '@/lib/security/request';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = handler(async (request: NextRequest) => {
  assertSameOrigin(request);

  // Two buckets: per-connection, and per-account so one address cannot be
  // hammered from a rotating set of IPs (Threat Model: brute force).
  await enforceRateLimit({
    key: ipRateKey(request, 'auth:login'),
    limit: env().AUTH_RATE_LIMIT_PER_15MIN,
    windowMs: WINDOW.FIFTEEN_MINUTES,
    message: 'Too many sign-in attempts. Please wait a few minutes and try again.',
  });

  const input = await parseJson(request, loginSchema);

  await enforceRateLimit({
    key: `auth:login:account:${input.identifier.trim().toLowerCase()}`,
    limit: env().AUTH_RATE_LIMIT_PER_15MIN,
    windowMs: WINDOW.FIFTEEN_MINUTES,
    message: 'Too many sign-in attempts for this account. Please wait a few minutes.',
  });

  const { userId } = await authenticate(input, { actorHint: clientHint(request) });

  const { token, expiresAt } = await createSession(userId, request.headers.get('user-agent'));
  await setSessionCookie(token, expiresAt);

  return ok({ user: { id: userId } });
});
