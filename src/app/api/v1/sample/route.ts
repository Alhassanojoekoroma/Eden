import { z } from "zod";
import { body, endpoint } from "@/server/http";
import { sampleEvent } from "@/server/sample";
import { eventSchema } from "@/lesson/contracts";
const request = z.strictObject({
  token: z.string().max(1200),
  event: eventSchema,
});
export const POST = endpoint(async (req) => {
  const { token, event } = await body(req, request);
  return sampleEvent(token, event);
});
