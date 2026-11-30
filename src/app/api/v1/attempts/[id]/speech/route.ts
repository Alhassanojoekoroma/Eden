import { z } from "zod";
import { requireUser } from "@/server/session";
import { readAttempt, budget } from "@/server/attempts";
import { database } from "@/server/db";
import { AppError } from "@/server/errors";
import { body, endpoint } from "@/server/http";
import { voiceRequest, synthesizeVoice } from "@/server/voice-provider";
import { localReview } from "@/server/mail";
import { requireConsent } from "@/server/catalogue";
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return endpoint(async () => {
    const userId = await requireUser(),
      id = (await params).id,
      { revision } = await body(
        req,
        z.strictObject({ revision: z.int().nonnegative() }),
      );
    const attempt = await readAttempt(userId, id);
    const line = attempt.plan?.actions[0];
    const config = voiceRequest();
    const profile = await requireConsent(userId);
    if (
      attempt.state.mode === "EXAM" ||
      attempt.state.completed ||
      profile.buddyMode === "OFF" || !profile.audioEnabled ||
      (profile.buddyMode === "QUIET" && attempt.feedback === "incorrect") ||
      attempt.state.revision !== revision ||
      line?.type !== "speak" ||
      !config ||
      (!localReview() && !(await database().lessonVersion.findFirst({
        where: {
          id: attempt.versionId,
          status: "APPROVED",
          reviews: { some: { approved: true } },
        },
      })))
    )
      throw new AppError(
        "VOICE_UNAVAILABLE",
        403,
        "Use the device voice for this lesson.",
      );
    if (
      !(await budget(database(), "voice/" + userId, 16, 86400000)) ||
      !(await budget(database(), "voice/global", 240, 86400000))
    )
      throw new AppError("VOICE_LIMIT", 429, "Use the device voice for now.");
    return synthesizeVoice(line.text, req.signal, config);
  })(req);
}
