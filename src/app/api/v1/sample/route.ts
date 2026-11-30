import { z } from "zod";
import { body, endpoint } from "@/server/http";
import { sampleCookie, sampleEvent } from "@/server/sample";
import { cookies } from "next/headers";
import { eventSchema } from "@/lesson/contracts";
const request = z.strictObject({
  token: z.string().max(1200),
  event: eventSchema,
});
export const POST = endpoint(async (req) => {
  const { token, event } = await body(req, request);
  const { expires, ...result } = sampleEvent(token, event);
  (await cookies()).set(sampleCookie, result.token, {
    path: "/sample",
    httpOnly: true,
    sameSite: "lax",
    secure: req.headers.get("origin")?.startsWith("https://"),
    expires: new Date(expires),
  });
  return result;
});
