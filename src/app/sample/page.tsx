import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { LessonRoom } from "@/components/lesson-room";
import { openSample, sampleEnabled, sampleCookie } from "@/server/sample";
import { angles } from "@/server/content";
export const dynamic = "force-dynamic";
export default async function Sample() {
  if (!sampleEnabled()) notFound();
  const preview = openSample((await cookies()).get(sampleCookie)?.value);
  return (
    <LessonRoom
      key={preview.state.id}
      lesson={preview.lesson}
      initial={{
        state: preview.state,
        feedback: preview.state.completed ? "correct" : undefined,
        explanation:
          preview.state.completed || preview.state.worked
            ? angles.rubric.explanation
            : undefined,
      }}
      formative={angles.rubric}
      sampleToken={preview.token}
    />
  );
}
