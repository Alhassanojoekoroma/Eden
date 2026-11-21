import { progressFor, requireConsent } from "@/server/catalogue";
import { requireUser } from "@/server/session";
import { endpoint } from "@/server/http";
export const GET = endpoint(async () => {
  const id = await requireUser();
  await requireConsent(id);
  return progressFor(id);
});
