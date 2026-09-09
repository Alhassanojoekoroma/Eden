import type { NextRequest } from 'next/server';
import { registerSchema } from '@/lib/auth/schemas';
import { registerUser } from '@/lib/auth/service';
import { createSession, setSessionCookie } from '@/lib/auth/session';
import { created, handler, parseJson } from '@/lib/http/response';
import { env } from '@/lib/env';
import { WINDOW, enforceRateLimit } from '@/lib/security/rate-limit';
import { assertSameOrigin, clientHint, ipRateKey } from '@/lib/security/request';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = handler(async (request: NextRequest) => {
  assertSameOrigin(request);

  await enforceRateLimit({
    key: ipRateKey(request, 'auth:register'),
    limit: env().AUTH_RATE_LIMIT_PER_15MIN,
    windowMs: WINDOW.FIFTEEN_MINUTES,
    message: 'Too many attempts from this connection. Please wait a few minutes.',
  });

  const input = await parseJson(request, registerSchema);
  const { userId } = await registerUser(input, { actorHint: clientHint(request) });

  const { token, expiresAt } = await createSession(userId, request.headers.get('user-agent'));
  await setSessionCookie(token, expiresAt);

  return created({
    user: { id: userId, email: input.email, displayName: input.displayName },
  });
});
