import { z } from "zod";
import { requireUser } from "@/server/session";
import { readAttempt, budget } from "@/server/attempts";
import { database } from "@/server/db";
import { AppError } from "@/server/errors";
import { body, endpoint } from "@/server/http";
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
    const url = process.env.TTS_ENDPOINT;
    if (
      attempt.state.mode === "EXAM" ||
      Boolean(attempt.feedback) ||
      attempt.state.revision !== revision ||
      line?.type !== "speak" ||
      process.env.EDEN_TTS_MODE !== "provider" ||
      !url ||
      new URL(url).protocol !== "https:" ||
      !process.env.TTS_API_KEY ||
      !process.env.TTS_MODEL ||
      !process.env.TTS_VOICE ||
      !(await database().lessonVersion.findFirst({
        where: {
          id: attempt.versionId,
          status: "APPROVED",
          reviews: { some: { approved: true } },
        },
      }))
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
    const result = await fetch(url, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.any([req.signal, AbortSignal.timeout(5000)]),
      headers: {
        Authorization: "Bearer " + process.env.TTS_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.TTS_MODEL,
        voice: process.env.TTS_VOICE,
        input: line.text,
        response_format: "mp3",
      }),
    });
    if (
      !result.ok ||
      !(result.headers.get("content-type") || "").startsWith("audio/")
    )
      throw new AppError(
        "VOICE_UNAVAILABLE",
        503,
        "Use the device voice for this lesson.",
      );
    return new Response(result.body, {
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "private, no-store",
      },
    });
  })(req);
}
