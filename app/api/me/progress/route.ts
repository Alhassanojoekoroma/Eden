import { requireUser } from '@/lib/auth/session';
import { handler, ok } from '@/lib/http/response';
import { getProgress } from '@/lib/learning/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = handler(async () => {
  const user = await requireUser();
  const progress = await getProgress(user.id);
  return ok({ progress });
});
