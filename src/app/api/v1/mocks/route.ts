import { z } from "zod";
import { requireUser } from "@/server/session";
import { body, endpoint } from "@/server/http";
import { startMock } from "@/server/mocks";

export const POST = endpoint(async (req) => {
  const user = await requireUser();
  const { key, form } = await body(
    req,
    z.strictObject({
      key: z.uuid(),
      form: z.enum(["core", "revision"]).optional(),
    }),
  );
  return startMock(user, key, form);
});
