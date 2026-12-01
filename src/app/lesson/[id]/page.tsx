import { lessonPaths } from "@/navigation";
import { database } from "@/server/db";
import { visibleVersions } from "@/server/catalogue";
import { notFound } from "next/navigation";
import { LessonRoom } from "@/components/lesson-room";
import { readAttempt } from "@/server/attempts";
import { pageUser } from "@/server/session";
import { AppError } from "@/server/errors";
import { liveVoiceAllowed } from "@/server/live-voice";
 import { localReview } from "@/server/mail";
export default async function LessonPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await pageUser("/lesson/" + id);
  const saved = await readAttempt(user.id, id, true).catch((e: unknown) => {
    if (e instanceof AppError && e.status === 404) notFound();
    throw e;
  });
  const {
    audioEnabled,
    buddyMode,
    voiceSpeed,
    voiceName,
    reducedMotion,
    celebrationSound,
    hapticsEnabled,
  } = user.profile!;
  const {
    approved,
    formative,
    lesson,
    state,
    feedback,
    explanation,
    plan,
    source,
  } = saved;
  let reviewHref: string | undefined;
  if (state.mode === "PRACTICE" && !formative?.course) {
    const related = await database().lessonVersion.findFirst({
      where: {
        ...visibleVersions(),
        lessonId: { startsWith: "course-" },
        lesson: {
          topic: {
            trackCode: saved.topic.trackCode,
            subjectCode: saved.topic.subjectCode,
          },
        },
        question: {
          rights: "EDEN_ORIGINAL",
          rubric: {
            path: ["course", "steps"],
            array_contains: [{ lesson: { id: lesson.id } }],
          },
        },
      },
      select: {
        lessonId: true,
        lesson: { select: { topic: { select: { subjectCode: true } } } },
      },
      orderBy: { number: "desc" },
    });
    reviewHref = related
      ? "/subjects/" +
        related.lesson.topic.subjectCode.replaceAll(" ", "-") +
        "?lesson=" +
        related.lessonId +
        "&track=" +
        saved.topic.trackCode
      : "/practice?topic=" + encodeURIComponent(saved.topicId);
  }
  return (
    <LessonRoom
      paths={lessonPaths(
        id,
        saved.versionId,
        saved.topic.subjectCode,
        saved.topic.trackCode,
        state.mode,
        saved.startingLesson,
      )}
      reviewHref={reviewHref}
      key={id}
      owner={user.id}
      formative={formative}
      lesson={lesson}
      initial={{ state, feedback, explanation, plan, source }}
      prefs={{
        audioEnabled,
        buddyMode,
        buddyUpdatedAt: user.profile!.updatedAt.toISOString(),
        voiceSpeed,
        voiceName,
        reducedMotion,
        celebrationSound,
        hapticsEnabled,
      }}
      model={
        approved &&
        process.env.EDEN_TUTOR_PROVIDER === "structured" &&
        Boolean(
          process.env.TUTOR_API_KEY &&
          process.env.TUTOR_ENDPOINT &&
          process.env.TUTOR_MODEL,
        )
      }
      liveVoice={state.mode !== "EXAM" && await liveVoiceAllowed(user.id)}
      remoteVoice={
        (approved || localReview()) && process.env.EDEN_TTS_MODE === "provider"
      }
    />
  );
}
