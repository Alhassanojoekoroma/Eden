import { ZodError, type ZodType } from "zod";
import { AppError } from "./errors";

export function endpoint(action: (req: Request) => Promise<unknown>) {
  return async (req: Request) => {
    const requestId = crypto.randomUUID();
    const headers = {
      "Cache-Control": "private, no-store",
      "X-Request-Id": requestId,
    };
    try {
      if (!["GET", "HEAD"].includes(req.method)) {
        const origin = req.headers.get("origin");
        const expected = new URL(process.env.AUTH_URL || req.url).origin;
        if (origin !== expected)
          throw new AppError(
            "INVALID_ORIGIN",
            403,
            "Reload the page and try again.",
          );
        if (
          req.headers.get("content-type")?.split(";")[0] !== "application/json"
        )
          throw new AppError("INVALID_BODY", 415, "Use a JSON request.");
      }
      const result = await action(req);
      if (result instanceof Response) {
        for (const [name, value] of Object.entries(headers))
          result.headers.set(name, value);
        return result;
      }
      return Response.json(result, { headers });
    } catch (err) {
      const problem =
        err instanceof AppError
          ? err
          : err instanceof ZodError || err instanceof SyntaxError
            ? new AppError(
                "INVALID_BODY",
                422,
                "Check your selections and try again.",
              )
            : new AppError(
                "SERVICE_UNAVAILABLE",
                503,
                "EDEN could not save or load this change. Try again.",
              );
      if (problem.status >= 500)
        console.error("EDEN request failed", {
          requestId,
          name: err instanceof Error ? err.name : "Error",
        });
      return Response.json(
        { code: problem.code, message: problem.message, requestId },
        { status: problem.status, headers },
      );
    }
  };
}
export async function body<T>(req: Request, schema: ZodType<T>) {
  const reader = req.body?.getReader();
  if (!reader) throw new AppError("INVALID_BODY", 422, "The request is empty.");
  const decoder = new TextDecoder();
  let size = 0,
    content = "";
  for (;;) {
    const part = await reader.read();
    if (part.done) break;
    size += part.value.byteLength;
    if (size > 4096) {
      await reader.cancel();
      throw new AppError("BODY_TOO_LARGE", 413, "The request is too large.");
    }
    content += decoder.decode(part.value, { stream: true });
  }
  return schema.parse(JSON.parse(content + decoder.decode()));
}
