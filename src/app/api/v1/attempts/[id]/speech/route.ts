import { z } from "zod";
import { narrationFor } from "@/lesson/narration";
import { encouragement } from "@/lesson/encouragement";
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
      { revision, purpose } = await body(
        req,
        z.strictObject({ revision: z.int().nonnegative(), purpose: z.enum(["hint", "question", "celebration"]).default("hint") }),
      );
    const attempt = await readAttempt(userId, id, purpose === "question");
    const line = attempt.plan?.actions[0];
    const config = voiceRequest();
    const profile = await requireConsent(userId);
    if (
      attempt.state.mode === "EXAM" ||
      (attempt.state.completed && purpose !== "celebration") ||
      (purpose === "celebration" && (attempt.feedback !== "correct" || profile.buddyMode !== "GUIDED")) ||
      profile.buddyMode === "OFF" || !profile.audioEnabled ||
      (profile.buddyMode === "QUIET" && attempt.feedback === "incorrect") ||
      attempt.state.revision !== revision ||
      (purpose === "hint" && line?.type !== "speak") ||
      (purpose === "question" && (attempt.state.stepPassed || profile.buddyMode !== "GUIDED")) ||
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
    if (purpose === "celebration") {
      const text = encouragement((attempt.state.stepIndex ?? 0) + attempt.state.submissions - 1, attempt.state.completed);
      return synthesizeVoice(text, req.signal, config);
    }
    if (purpose === "question") {
      const lesson = attempt.formative?.course?.steps[attempt.state.stepIndex ?? 0]?.lesson ?? attempt.lesson;
      return synthesizeVoice(narrationFor(lesson), req.signal, config, fetch, 1600);
    }
    if (line?.type !== "speak") throw new AppError("VOICE_UNAVAILABLE", 403, "No tutor guidance available.");
    return synthesizeVoice(line.text, req.signal, config);
  })(req);
}
