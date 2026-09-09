import { requireUser } from '@/lib/auth/session';
import { handler, ok } from '@/lib/http/response';
import { listPracticeSets } from '@/lib/learning/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = handler(async () => {
  const user = await requireUser();
  const sets = await listPracticeSets(user.id);
  return ok({ practiceSets: sets });
});
