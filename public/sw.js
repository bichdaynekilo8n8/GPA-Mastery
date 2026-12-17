const CACHE = "mastery-v1.0.4"
self.addEventListener("install", (e) => e.waitUntil(self.skipWaiting()))
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if (k.startsWith("mastery-") && k !== CACHE) await caches.delete(k)
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener("fetch", (event) => {
  const request = event.request,
    u = new URL(request.url)
  if (
    request.method !== "GET" ||
    u.origin !== self.location.origin ||
    u.pathname.startsWith("/api/") ||
    u.search ||
    !(u.pathname === "/" || /\.(css|js|mjs|woff2|webp|webmanifest|gz)$/.test(u.pathname))
  )
    return
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE)
      const hit = await cache.match(request)
      if (hit && u.pathname.startsWith("/assets/")) return hit
      try {
        const res = await fetch(request)
        if (res.ok && !res.redirected && res.type === "basic") await cache.put(request, res.clone())
        return res
      } catch {
        return hit || Response.error()
      }
    })(),
  )
})
self.addEventListener("message", (event) => {
  if (event.data?.preload)
    event.waitUntil(
      (async () => {
        const cache = await caches.open(CACHE)
        await Promise.allSettled(
          event.data.preload
            .filter(
              (p) =>
                p.startsWith("/") && !p.startsWith("//") && !p.startsWith("/api") && !p.includes("?"),
            )
            .map((p) => cache.add(p)),
        )
      })(),
    )
})
