import { notFound } from "next/navigation";
import { pageUser } from "@/server/session";
import { roadmap } from "@/server/roadmap";
import { AppError } from "@/server/errors";
import { StudentShell } from "@/components/student-shell";
import { Roadmap } from "@/components/roadmap";
export default async function Subject({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { id } = await pageUser();
  const path = await roadmap(id, (await params).code).catch((e) => {
    if (e instanceof AppError && e.status === 404) notFound();
    throw e;
  });
  return (
    <StudentShell active="/subjects">
      <Roadmap {...path} />
    </StudentShell>
  );
}
