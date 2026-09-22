import { handler, ok } from '@/lib/http/response';
import { listOfflinePacks } from '@/lib/offline/packs';

export const runtime = 'nodejs';

export const GET = handler(async () => {
  const packs = await listOfflinePacks();
  return ok({ packs });
});
