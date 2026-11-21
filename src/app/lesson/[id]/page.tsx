import { database } from "@/server/db";
import { notFound } from "next/navigation";
import { LessonRoom } from "@/components/lesson-room";
import { readAttempt } from "@/server/attempts";
import { pageUser } from "@/server/session";
import { AppError } from "@/server/errors";
export default async function LessonPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await pageUser();
  const saved = await readAttempt(user.id, (await params).id).catch(
    (e: unknown) => {
      if (e instanceof AppError && e.status === 404) notFound();
      throw e;
    },
  );
  const { audioEnabled, voiceSpeed, voiceName, reducedMotion } = user.profile!;
  const approved =
    (
      await database().lessonVersion.findUnique({
        where: { id: saved.versionId },
        select: { status: true },
      })
    )?.status === "APPROVED";
  return (
    <LessonRoom
      lesson={saved.lesson}
      initial={saved}
      prefs={{ audioEnabled, voiceSpeed, voiceName, reducedMotion }}
      model={
        approved &&
        process.env.EDEN_TUTOR_PROVIDER === "structured" &&
        Boolean(
          process.env.TUTOR_API_KEY &&
            process.env.TUTOR_ENDPOINT &&
            process.env.TUTOR_MODEL,
        )
      }
      remoteVoice={
        approved &&
        process.env.EDEN_TTS_MODE === "provider" &&
        Boolean(process.env.TTS_API_KEY && process.env.TTS_ENDPOINT)
      }
    />
  );
}
