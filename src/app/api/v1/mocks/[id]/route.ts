import { requireUser } from "@/server/session";
import { body, endpoint } from "@/server/http";
import { readMock, changeMock, mockInput } from "@/server/mocks";

type Context = { params: Promise<{ id: string }> };
export function GET(request: Request, { params }: Context) {
  return endpoint(async () => readMock(await requireUser(), (await params).id))(
    request,
  );
}
export function POST(request: Request, { params }: Context) {
  return endpoint(async (req) =>
    changeMock(
      await requireUser(),
      (await params).id,
      await body(req, mockInput),
    ),
  )(request);
}
