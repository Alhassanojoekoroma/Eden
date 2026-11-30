export function authOrigin() {
  const address = process.env.AUTH_URL || process.env.NEXTAUTH_URL;
  if (!address) return undefined;
  const url = URL.parse(address);
  return url && ["http:", "https:"].includes(url.protocol) ? url.origin : null;
}

export function requestOrigin(headers: Headers, fallback?: string) {
  const host = headers.get("host");
  const scheme =
    headers.get("x-forwarded-proto") ||
    (fallback && new URL(fallback).protocol.slice(0, -1));
  if (
    !host ||
    !/^[\w.:[\]-]+$/.test(host) ||
    (scheme !== "http" && scheme !== "https")
  )
    return null;
  return URL.parse(scheme + "://" + host)?.origin ?? null;
}

export function matchesAuthOrigin(
  origin: string | null,
  configured = authOrigin(),
) {
  return Boolean(origin && (configured === undefined || origin === configured));
}

export function loopback(origin: string) {
  const host = URL.parse(origin)?.hostname;
  return host === "localhost" || host === "127.0.0.1" || host === "[::1]";
}

export function sameAppRequest(req: Request) {
  const active = requestOrigin(req.headers, req.url);
  if (!active || req.headers.get("origin") !== active) return false;
  const configured = authOrigin();
  return (
    matchesAuthOrigin(active, configured) ||
    Boolean(
      configured &&
      process.env.EDEN_LOCAL_REVIEW === "true" &&
      !process.env.VERCEL &&
      loopback(active) &&
      loopback(configured) &&
      new URL(active).protocol === new URL(configured).protocol,
    )
  );
}
