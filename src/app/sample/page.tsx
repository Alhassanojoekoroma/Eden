import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { LessonRoom } from "@/components/lesson-room";
import { openSample, sampleEnabled, sampleCookie } from "@/server/sample";
import { angles } from "@/server/content";
import { sessionId } from "@/server/session";
import { publicBuddyPreferences } from "@/server/buddy-preferences";
import { analogousExample } from "@/lesson/feedback";
export const dynamic = "force-dynamic";
export default async function Sample() {
  if (!sampleEnabled()) notFound();
  const preview = openSample((await cookies()).get(sampleCookie)?.value);
  const buddy = await publicBuddyPreferences(await sessionId());
  return (
    <LessonRoom
      {...buddy}
      key={preview.state.id}
      lesson={preview.lesson}
      initial={{
        state: preview.state,
        feedback: preview.state.completed ? "correct" : undefined,
        explanation: preview.state.completed
          ? angles.rubric.explanation
          : preview.state.worked
            ? analogousExample(angles.lesson, angles.rubric)
            : undefined,
      }}
      formative={angles.rubric}
      sampleToken={preview.token}
    />
  );
}
