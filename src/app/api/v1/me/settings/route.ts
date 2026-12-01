import { z } from "zod";
import { buddyModeSchema } from "@/lesson/buddy";
import { requireUser } from "@/server/session";
import { requireConsent } from "@/server/catalogue";
import { database } from "@/server/db";
import { AppError } from "@/server/errors";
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
export const PATCH = endpoint(async (req) => {
  const userId = await requireUser();
  await requireConsent(userId);
  const input = await body(req, z.union([
    z.strictObject({ buddyMode: buddyModeSchema, owner: z.string().max(120) }),
    z.strictObject({ audioEnabled: z.boolean(), owner: z.string().max(120) }),
  ]));
  const { owner, ...data } = input;
  if (owner !== userId) throw new AppError("ACCOUNT_CHANGED", 409, "Reopen settings for the current student.");
  const { updatedAt } = await database().learnerProfile.update({
    where: { userId }, data, select: { updatedAt: true },
  });
  return { saved: true, updatedAt: updatedAt.toISOString() };
});
