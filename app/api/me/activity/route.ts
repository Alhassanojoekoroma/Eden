import { requireUser } from '@/lib/auth/session';
import { handler, ok } from '@/lib/http/response';
import { listRecentActivity } from '@/lib/learning/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = handler(async () => {
  const user = await requireUser();
  const activity = await listRecentActivity(user.id);
  return ok({ activity });
});
