const root = new URL(self.registration.scope)
const prefix = "mastery:" + root.pathname + ":"
const CACHE = prefix + (self.preloadConfig?.version || "v2")
const eligible = (u) => {
  if (u.origin !== root.origin || !u.pathname.startsWith(root.pathname) || u.search || u.hash)
    return false
  const path = u.pathname.slice(root.pathname.length)
  return (
    !path.startsWith("api/") &&
    (path === "" || path === "index.html" || /\.(css|js|mjs|woff2|webp|webmanifest|gz)$/.test(path))
  )
}
self.addEventListener("install", (e) =>
  e.waitUntil(
    (async () => {
      if (self.preloadConfig) {
        const cache = await caches.open(CACHE)
        await cache.addAll(
          self.preloadConfig.assets.map((p) => new Request(new URL(p, root), { cache: "reload" })),
        )
      }
      await self.skipWaiting()
    })(),
  ),
)
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if (
          (k.startsWith(prefix) && k !== CACHE) ||
          (root.pathname === "/" && /^mastery-v[0-9.]+$/.test(k))
        )
          await caches.delete(k)
      await self.clients.claim()
    })(),
  ),
)
self.addEventListener("fetch", (event) => {
  const request = event.request,
    u = new URL(request.url)
  if (request.method !== "GET" || !eligible(u) || request.headers.has("range")) return
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE)
      // Only the versioned public build is independent of Origin and Accept headers.
      const hit = await cache.match(request, { ignoreVary: !!self.preloadConfig })
      if (hit && (self.preloadConfig || u.pathname.startsWith(root.pathname + "assets/"))) return hit
      try {
        const res = await fetch(request)
        if (res.ok && !res.redirected && res.type === "basic" && !self.preloadConfig)
          await cache.put(request, res.clone()).catch(() => {})
        return res
      } catch {
        return hit || Response.error()
      }
    })(),
  )
})
self.addEventListener("message", (event) => {
  if (self.preloadConfig || !Array.isArray(event.data?.preload)) return
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE)
      await Promise.allSettled(
        event.data.preload.map(async (p) => {
          const url = new URL(p, root)
          if (eligible(url)) await cache.add(url)
        }),
      )
    })(),
  )
})
