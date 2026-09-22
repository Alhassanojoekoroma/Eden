/* eslint-disable */
/**
 * PastPaper Salone service worker.
 *
 * Implements the cache strategy from the Offline & Low-Bandwidth spec
 * (section 4). Written by hand rather than generated so each decision is
 * visible and reviewable:
 *
 *   App shell + versioned static assets  -> cache-first
 *   Exam / subject / paper metadata      -> stale-while-revalidate
 *   Dynamic user data                    -> network-first, cached fallback
 *   Large document assets                -> never cached automatically
 *   AI endpoints                         -> never cached, never queued
 *
 * Bump CACHE_VERSION to invalidate every cache on the next activation.
 */

const CACHE_VERSION = 'v1';
const SHELL_CACHE = `pps-shell-${CACHE_VERSION}`;
const METADATA_CACHE = `pps-metadata-${CACHE_VERSION}`;
const RUNTIME_CACHE = `pps-runtime-${CACHE_VERSION}`;
const ALL_CACHES = [SHELL_CACHE, METADATA_CACHE, RUNTIME_CACHE];

/** Routes precached so the app opens with no connection at all. */
const SHELL_ROUTES = ['/offline-fallback', '/library', '/manifest.webmanifest'];

/** Metadata endpoints that are safe to serve slightly stale. */
const METADATA_PATTERNS = [
  /^\/api\/exams/,
  /^\/api\/subjects/,
  /^\/api\/offline\/packs$/,
  /^\/api\/papers(\?|$)/,
  /^\/api\/papers\/[^/]+$/,
];

/** Never cached: private, expensive, or rights-gated. */
const NEVER_CACHE_PATTERNS = [
  /^\/api\/ai\//,
  /^\/api\/auth\//,
  /^\/api\/me\//,
  /^\/api\/sync\//,
  /^\/api\/papers\/[^/]+\/download$/,
  /^\/api\/papers\/[^/]+\/access$/,
  /^\/api\/practice-/,
  /^\/api\/guides/,
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) =>
        // A failed precache must not block installation on a flaky connection.
        Promise.allSettled(SHELL_ROUTES.map((route) => cache.add(route))),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => !ALL_CACHES.includes(key)).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const request = event.request;

  // Only GET is ever served from cache. Mutations always go to the network so a
  // queued write is never silently satisfied by a stale response.
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const path = url.pathname + url.search;

  // Matched on the pathname alone. Several of these patterns are anchored with
  // `$`, so testing them against the query string too would let
  // `/api/papers/:id/download?anything` slip past the list and be cached as
  // ordinary API traffic — caching a rights-gated signed URL.
  if (NEVER_CACHE_PATTERNS.some((pattern) => pattern.test(url.pathname))) return;

  // Next.js build output is content-hashed, so it is immutable.
  if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(cacheFirst(request, SHELL_CACHE));
    return;
  }

  if (METADATA_PATTERNS.some((pattern) => pattern.test(path))) {
    event.respondWith(staleWhileRevalidate(request, METADATA_CACHE));
    return;
  }

  // Page navigations: network first so students see fresh content when online,
  // with the cached shell as the fallback when they are not.
  if (request.mode === 'navigate') {
    event.respondWith(navigationHandler(request));
    return;
  }

  if (url.pathname.startsWith('/api/')) {
    event.respondWith(networkFirst(request, RUNTIME_CACHE));
  }
});

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch (error) {
    return new Response('Offline', { status: 503, statusText: 'Offline' });
  }
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);

  const network = fetch(request)
    .then((response) => {
      if (response.ok) cache.put(request, response.clone());
      return response;
    })
    .catch(() => null);

  if (cached) {
    // Refresh in the background; the student sees the cached copy immediately.
    return cached;
  }

  const response = await network;
  return response ?? offlineJson();
}

async function networkFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch (error) {
    const cached = await cache.match(request);
    return cached ?? offlineJson();
  }
}

async function navigationHandler(request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(RUNTIME_CACHE);
      cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    const cache = await caches.open(RUNTIME_CACHE);
    const cached = await cache.match(request);
    if (cached) return cached;

    const shell = await caches.open(SHELL_CACHE);
    const fallback = await shell.match('/offline-fallback');
    return (
      fallback ??
      new Response('<h1>You are offline</h1><p>Reconnect to load this page.</p>', {
        status: 503,
        headers: { 'content-type': 'text/html; charset=utf-8' },
      })
    );
  }
}

function offlineJson() {
  return new Response(
    JSON.stringify({
      error: {
        code: 'OFFLINE',
        message: 'You are offline. This part of PastPaper Salone needs a connection.',
        details: [],
      },
      meta: { requestId: 'offline' },
    }),
    { status: 503, headers: { 'content-type': 'application/json' } },
  );
}
