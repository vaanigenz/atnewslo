const CACHE_NAME = "atnewslo-v14";
self.addEventListener("install", (e) =>
  e.waitUntil(
    (async () => {
      // A first-time visitor has already fetched HTML and JS before this worker takes control.
      const page = await fetch("/", { cache: "reload" });
      if (page.ok && !page.redirected && !/private|no-store/.test(page.headers.get("cache-control") || "")) {
        const assets = new Set();
        const html = await page.clone().text();
        for (const match of html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+\.(?:js|css))"/g))
          assets.add(match[1]);
        const cache = await caches.open(CACHE_NAME);
        if (assets.size) await cache.addAll([...assets]);
        await cache.put("/", page);
      }
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if (k.startsWith("atnewslo-") && k !== CACHE_NAME) await caches.delete(k);
      await self.clients.claim();
    })(),
  ),
);
// Cache public reader shell and versioned assets only. No account or API responses.
self.addEventListener("fetch", (event) => {
  const r = event.request,
    u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin || r.headers.has("authorization")) return;
  const shell = r.mode === "navigate" && u.pathname === "/";
  if (!shell && !u.pathname.startsWith("/_next/static/") && !u.pathname.startsWith("/brand/")) return;
  const key = shell ? "/" : r;
  event.respondWith(
    (async () => {
      const c = await caches.open(CACHE_NAME);
      try {
        const result = await fetch(r);
        if (
          result.ok &&
          !result.redirected &&
          !/private|no-store/.test(result.headers.get("cache-control") || "")
        )
          await c.put(key, result.clone()).catch(() => {});
        return result;
      } catch {
        return (await c.match(key)) || Response.error();
      }
    })(),
  );
});
self.addEventListener("push", (event) => {
  const data = event.data ? event.data.json() : {};
  event.waitUntil(
    self.registration.showNotification(data.title || "AT@NewsLo", {
      body: data.body || "New verified update from your mandal.",
      icon: "/brand/app-icon.svg",
      badge: "/brand/symbol.svg",
      data: { url: data.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/", location.origin);
  event.waitUntil(self.clients.openWindow(url.origin === location.origin ? url.href : "/"));
});
