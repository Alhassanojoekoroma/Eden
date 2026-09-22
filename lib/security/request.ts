import 'server-only';
import { createHash } from 'node:crypto';
import { env } from '@/lib/env';
import { forbidden } from '@/lib/http/errors';

/**
 * Request-level security helpers: client identification for rate limiting and
 * same-origin enforcement for state-changing requests.
 */

/**
 * Best-effort client address. Behind a proxy we trust the left-most
 * x-forwarded-for entry; there is no attempt to be authoritative, because this
 * value is only ever used for rate-limit bucketing and coarse audit hints.
 */
export function clientAddress(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}

/**
 * A short, salted, non-reversible fingerprint of the client address.
 * Stored on audit rows instead of a raw IP so security logging does not become
 * a personal-data store (Threat Model section 7, PRD section 16).
 */
export function clientHint(request: Request): string {
  const address = clientAddress(request);
  if (address === 'unknown') return 'unknown';
  return createHash('sha256')
    .update(`${env().AUTH_SECRET}:${address}`)
    .digest('hex')
    .slice(0, 16);
}

/** Rate-limit bucket key for an unauthenticated caller. */
export function ipRateKey(request: Request, scope: string): string {
  return `${scope}:ip:${clientHint(request)}`;
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * The hosts this request may legitimately claim to come from.
 *
 * The Host header is what the browser actually connected to, so it is the
 * authoritative comparison for a same-origin check. APP_URL is included as
 * well, because a deployment behind a proxy may rewrite Host. Comparing against
 * APP_URL alone was too brittle: any host mismatch (127.0.0.1 vs localhost, a
 * preview domain, a different port) rejected every mutating request.
 */
function allowedHosts(request: Request): Set<string> {
  const hosts = new Set<string>();

  const forwardedHost = request.headers.get('x-forwarded-host');
  if (forwardedHost) hosts.add(forwardedHost.split(',')[0]!.trim().toLowerCase());

  const host = request.headers.get('host');
  if (host) hosts.add(host.trim().toLowerCase());

  try {
    hosts.add(new URL(env().APP_URL).host.toLowerCase());
  } catch {
    // APP_URL is validated at boot, so this cannot normally happen.
  }

  return hosts;
}

/**
 * CSRF defence, layer two.
 *
 * Layer one is the SameSite=Lax session cookie, which already blocks
 * cross-site POSTs from a browser. This adds an explicit Origin/Referer check so
 * a mistake in cookie configuration cannot silently open the whole API up.
 *
 * Note that Server Actions get this check from Next.js itself; this guard
 * covers the JSON API routes.
 */
export function assertSameOrigin(request: Request): void {
  if (SAFE_METHODS.has(request.method)) return;

  const hosts = allowedHosts(request);
  const rejection = forbidden('This request did not come from PastPaper Salone.');

  const origin = request.headers.get('origin');
  if (origin) {
    // A literal "null" origin (sandboxed iframe, some redirects) is not trusted.
    if (origin === 'null') throw rejection;
    try {
      if (!hosts.has(new URL(origin).host.toLowerCase())) throw rejection;
    } catch (error) {
      if (error === rejection) throw error;
      throw rejection;
    }
    return;
  }

  // No Origin header (some older browsers on non-CORS requests): fall back to
  // Referer.
  const referer = request.headers.get('referer');
  if (referer) {
    try {
      if (!hosts.has(new URL(referer).host.toLowerCase())) throw rejection;
    } catch (error) {
      if (error === rejection) throw error;
      throw rejection;
    }
    return;
  }

  // Neither header present. Browsers always send at least one on a cross-origin
  // form POST, so this is either a same-origin fetch from an old client or a
  // non-browser caller; allow it and let authentication do the real work.
}
