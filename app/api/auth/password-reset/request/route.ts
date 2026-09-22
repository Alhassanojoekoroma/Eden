import type { NextRequest } from 'next/server';
import { passwordResetRequestSchema } from '@/lib/auth/schemas';
import { requestPasswordReset } from '@/lib/auth/service';
import { handler, ok, parseJson } from '@/lib/http/response';
import { env } from '@/lib/env';
import { WINDOW, enforceRateLimit } from '@/lib/security/rate-limit';
import { assertSameOrigin, clientHint, ipRateKey } from '@/lib/security/request';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = handler(async (request: NextRequest) => {
  assertSameOrigin(request);

  await enforceRateLimit({
    key: ipRateKey(request, 'auth:reset'),
    limit: 5,
    windowMs: WINDOW.FIFTEEN_MINUTES,
    message: 'Too many reset requests. Please wait a few minutes.',
  });

  const input = await parseJson(request, passwordResetRequestSchema);
  const result = await requestPasswordReset(input.email, { actorHint: clientHint(request) });

  // No email transport is configured for Phase 1 (see docs/DECISIONS.md D-005).
  // In development the link is logged server-side so the flow is testable;
  // in production nothing is emitted and the token stays unusable until an
  // email provider is wired in.
  if (result && env().APP_ENV === 'development') {
    console.info(
      `[dev] Password reset link: ${env().APP_URL}/reset-password?token=${result.token}`,
    );
  }

  // Always the same response, whether or not the account exists.
  return ok({
    message:
      'If that email address has an account, we have started a password reset for it.',
  });
});
