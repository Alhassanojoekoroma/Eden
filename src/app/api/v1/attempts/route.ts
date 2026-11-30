import { startSchema } from "@/lesson/contracts";
import { startAttempt, startSubjectCheck } from "@/server/attempts";
import { requireUser } from "@/server/session";
import { body, endpoint } from "@/server/http";
export const POST = endpoint(async (req) => {
  const userId = await requireUser();
  const input = await body(req, startSchema);
  if ("intent" in input) return startSubjectCheck(userId, input);
  return startAttempt(userId, input.lessonVersionId, input.mode, input.key);
});
