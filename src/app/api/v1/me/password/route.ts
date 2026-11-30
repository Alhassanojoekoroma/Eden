import { z } from "zod";
import { body, endpoint } from "@/server/http";
import { requireUser } from "@/server/session";
import { changePassword, newPassword } from "@/server/access";
const schema = z.strictObject({
  current: z.string().min(1).max(128),
  password: newPassword,
});
export const PUT = endpoint(async (req) => {
  const userId = await requireUser();
  const { current, password } = await body(req, schema);
  return changePassword(userId, current, password);
});
