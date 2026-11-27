import { notFound } from "next/navigation";
import { pageUser } from "@/server/session";
import { roadmap } from "@/server/roadmap";
import { AppError } from "@/server/errors";
import { StudentShell } from "@/components/student-shell";
import { Roadmap } from "@/components/roadmap";
export default async function Subject({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ lesson?: string; after?: string; track?: string }>;
}) {
  const { code } = await params;
  const { lesson, after, track } = await searchParams;
  const trackCode =
    track && ["NPSE", "BECE", "WASSCE"].includes(track) ? track : undefined;
  const query = new URLSearchParams();
  if (lesson) query.set("lesson", lesson);
  else if (after) query.set("after", after);
  if (trackCode) query.set("track", trackCode);
  const { id } = await pageUser(
    "/subjects/" + code + (query.size ? "?" + query : ""),
  );
  const path = await roadmap(id, code, trackCode).catch((e) => {
    if (e instanceof AppError && e.status === 404) notFound();
    throw e;
  });
  return (
    <StudentShell active="/subjects">
      <Roadmap
        key={[code, trackCode, lesson, after].join("/")}
        {...path}
        requested={lesson}
        after={after}
      />
    </StudentShell>
  );
}
