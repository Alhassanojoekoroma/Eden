import { database } from "@/server/db";
import { requireConsent, visibleVersions } from "@/server/catalogue";
import { requireUser } from "@/server/session";
import { endpoint } from "@/server/http";
import { missing } from "@/server/errors";
import { lessonSchema } from "@/lesson/contracts";
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return endpoint(async () => {
    const profile = await requireConsent(await requireUser());
    const row = await database().lessonVersion.findFirst({
      where: {
        id: (await params).id,
        ...visibleVersions(),
        lesson: { topic: { trackCode: profile.trackCode } },
      },
    });
    if (!row) missing();
    return lessonSchema.parse(row.definition);
  })(req);
}
