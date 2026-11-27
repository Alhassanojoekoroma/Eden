import { z } from "zod";
import { requireUser } from "@/server/session";
import { requireConsent } from "@/server/catalogue";
import { database } from "@/server/db";
import { body, endpoint } from "@/server/http";
const settings = z.strictObject({
  audioEnabled: z.boolean(),
  voiceSpeed: z.number().min(0.7).max(1.4),
  voiceName: z.string().max(120),
  reducedMotion: z.boolean(),
  celebrationSound: z.boolean().optional(),
  hapticsEnabled: z.boolean().optional(),
});
export const PUT = endpoint(async (req) => {
  const userId = await requireUser();
  await requireConsent(userId);
  await database().learnerProfile.update({
    where: { userId },
    data: await body(req, settings),
  });
  return { saved: true };
});
