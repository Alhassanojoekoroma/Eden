import { handlers } from "@/auth";
import type { NextRequest } from "next/server";
import { learningDestination, withDestination } from "@/navigation";
import { loopback, matchesAuthOrigin, requestOrigin } from "@/server/origin";

async function handle(req: NextRequest) {
  const active = requestOrigin(req.headers, req.url);
  const recovery = "/signin?error=OriginMismatch";
  if (!active || !matchesAuthOrigin(active))
    return new Response(null, {
      status: 303,
      headers: { Location: recovery, "Cache-Control": "no-store" },
    });

  const res = await handlers[req.method === "POST" ? "POST" : "GET"](req);
  const location = res.headers.get("location");
  if (!location) return res;
  const target = URL.parse(location, active);
  if (
    target?.origin === "https://accounts.google.com" &&
    target.pathname === "/o/oauth2/v2/auth"
  )
    return res;

  // NextRequest normalizes loopback names in Auth.js error URLs. Emit a relative
  // Location so even that response stays on the hostname the learner opened.
  let path = recovery;
  if (
    target &&
    (target.origin === active ||
      (loopback(active) &&
        loopback(target.origin) &&
        target.port === new URL(active).port &&
        target.protocol === new URL(active).protocol))
  ) {
    if (target.pathname === "/signin") {
      const callback =
        target.searchParams.get("callbackUrl") ??
        req.cookies.get("authjs.callback-url")?.value ??
        req.cookies.get("__Secure-authjs.callback-url")?.value;
      const next = callback?.startsWith(active + "/")
        ? callback.slice(active.length)
        : callback;
      path = withDestination("/signin", next);
      const error = target.searchParams.get("error");
      if (error)
        path +=
          (path.includes("?") ? "&" : "?") + new URLSearchParams({ error });
    } else {
      path = learningDestination(target.pathname + target.search);
    }
  }
  // Auth.js uses an immutable Response.redirect on provider errors.
  const response = new Response(res.body, res);
  response.headers.set("location", path);
  return response;
}

export { handle as GET, handle as POST };
export const runtime = "nodejs";
