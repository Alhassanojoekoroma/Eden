// Only public application assets enter this cache. Authenticated responses always go to the network.
const cacheName = "eden-study-shell-v1";
async function prepare() {
  const cache = await caches.open(cacheName);
  const shell = await fetch("/offline-study", {
    credentials: "omit",
    cache: "no-cache",
  });
  if (!shell.ok) throw Error("Offline shell unavailable");
  const html = await shell.clone().text();
  const urls = new Set(
    [...html.matchAll(/(?:src|href)="(\/_next\/static\/[^" ]+)"/g)].map(
      (match) => match[1].replaceAll("&amp;", "&"),
    ),
  );
  for (const url of urls) {
    if (!(await cache.match(url))) {
      const response = await fetch(url, { credentials: "omit" });
      if (!response.ok) throw Error("Offline asset unavailable");
      await cache.put(url, response);
    }
  }
  await cache.put("/offline-study", shell);
}
self.addEventListener("install", (event) =>
  event.waitUntil(prepare().then(() => self.skipWaiting())),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim()),
);
self.addEventListener("message", (event) => {
  if (event.data === "refresh-study-shell") event.waitUntil(prepare());
});
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || event.request.method !== "GET")
    return;
  if (
    event.request.mode === "navigate" &&
    /^\/lesson\/[\w-]+$/.test(url.pathname)
  ) {
    event.respondWith(
      fetch(event.request).catch(async () =>
        (await caches.open(cacheName))
          .match("/offline-study")
          .then((r) => r || Response.error()),
      ),
    );
  } else if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches
        .open(cacheName)
        .then(
          async (cache) =>
            (await cache.match(event.request)) || fetch(event.request),
        ),
    );
  }
});
