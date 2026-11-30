import { readAttempt } from "@/server/attempts";
import { requireUser } from "@/server/session";
import { endpoint } from "@/server/http";
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return endpoint(async () =>
    readAttempt(await requireUser(), (await params).id),
  )(req);
}
