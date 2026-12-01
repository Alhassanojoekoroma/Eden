import { z } from "zod";
import { body, endpoint } from "@/server/http";
import { requireUser } from "@/server/session";
import { requireConsent } from "@/server/catalogue";
import { budget } from "@/server/attempts";
import { database } from "@/server/db";
import { AppError } from "@/server/errors";
import { simulationStateSchema } from "@/lesson/simulation/contracts";
import { verifySimulation } from "@/server/simulation-questions";
import { respondAsTutor } from "@/lesson/simulation/tutor";
import { voiceRequest, synthesizeVoice } from "@/server/voice-provider";

export const POST = endpoint(async (req) => {
  const user = await requireUser(), profile = await requireConsent(user);
  const input = await body(req, z.strictObject({
    simulationState: simulationStateSchema,
    mode: z.enum(["question", "check", "hint", "why", "remediate"]),
  }), 16000);
  const state = verifySimulation(user, input.simulationState);
  const config = voiceRequest();
  if (!config || !profile.audioEnabled || profile.buddyMode === "OFF" ||
      (input.mode === "question" && profile.buddyMode !== "GUIDED") ||
      profile.trackCode !== state.examLevel)
    throw new AppError("VOICE_UNAVAILABLE", 403, "Use the device voice for this question.");
  const result = input.mode === "question" ? undefined : respondAsTutor({
    simulationState: state, mode: input.mode,
  });
  if (input.mode === "check" && profile.buddyMode === "QUIET" && !result?.isCorrect)
    throw new AppError("VOICE_UNAVAILABLE", 403, "Quiet mode is enabled.");
  if (!(await budget(database(), "voice/" + user, 16, 86400000)) ||
      !(await budget(database(), "voice/global", 240, 86400000)))
    throw new AppError("VOICE_LIMIT", 429, "Use the device voice for now.");
  // Speak only signed questions or server-computed guidance, never arbitrary client text.
  return synthesizeVoice(result?.speechText ?? state.promptText, req.signal, config, fetch, 1600);
});
