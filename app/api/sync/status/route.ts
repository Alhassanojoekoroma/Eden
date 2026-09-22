import { requireUser } from '@/lib/auth/session';
import { handler, ok } from '@/lib/http/response';
import { getSyncStatus } from '@/lib/offline/sync';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = handler(async () => {
  const user = await requireUser();
  const status = await getSyncStatus(user.id);
  return ok({ status });
});
