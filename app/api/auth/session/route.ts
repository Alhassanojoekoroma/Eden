import { getCurrentUser } from '@/lib/auth/session';
import { handler, ok } from '@/lib/http/response';
import { isAIConfigured } from '@/lib/env';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = handler(async () => {
  const user = await getCurrentUser();

  return ok({
    // Only non-sensitive profile fields are exposed to the client.
    user: user
      ? {
          id: user.id,
          displayName: user.displayName,
          email: user.email,
          examFocus: user.examFocus,
        }
      : null,
    features: { aiStudy: isAIConfigured() },
  });
});
