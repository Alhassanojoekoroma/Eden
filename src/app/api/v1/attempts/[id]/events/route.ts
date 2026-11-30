import { eventSchema } from "@/lesson/contracts";
import { applyEvent } from "@/server/attempts";
import { requireUser } from "@/server/session";
import { body, endpoint } from "@/server/http";
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  return endpoint(async () =>
    applyEvent(
      await requireUser(),
      (await params).id,
      await body(req, eventSchema),
      req.signal,
    ),
  )(req);
}
