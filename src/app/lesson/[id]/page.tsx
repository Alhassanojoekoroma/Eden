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
  return <LessonRoom lesson={saved.lesson} initial={saved} />;
}
