import { notFound } from "next/navigation";
import { LessonRoom } from "@/components/lesson-room";
import { openSample, sampleEnabled } from "@/server/sample";
export const dynamic = "force-dynamic";
export default function Sample() {
  if (!sampleEnabled()) notFound();
  const preview = openSample();
  return (
    <LessonRoom
      lesson={preview.lesson}
      initial={{ state: preview.state }}
      sampleToken={preview.token}
    />
  );
}
