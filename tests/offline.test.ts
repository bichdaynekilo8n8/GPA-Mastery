import { test } from "node:test"
import { readFileSync } from "node:fs"
import assert from "node:assert/strict"
import { runInNewContext } from "node:vm"
for (const path of ["/", "/GPA-Mastery/"])
  test(
    path + " PWA lưu giao diện cho ngoại tuyến nhưng không cache API, ghi hoặc khác origin",
    async () => {
      let online = true
      const map = new Map<string, Response>()
      let listener: (e: { request: Request; respondWith: (p: Promise<Response>) => void }) => void
      const origin = "https://mastery.test"
      runInNewContext(readFileSync("public/sw.js", "utf8"), {
        URL,
        Response,
        self: {
          location: { origin },
          registration: { scope: origin + path },
          addEventListener: (type: string, fn: typeof listener) => {
            if (type === "fetch") listener = fn
          },
        },
        fetch: async () => {
          if (!online) throw Error()
          return {
            ok: true,
            type: "basic",
            redirected: false,
            clone: () => new Response("offline copy"),
          }
        },
        caches: {
          open: async () => ({
            match: (r: Request) => map.get(r.url)?.clone(),
            put: (r: Request, res: Response) => map.set(r.url, res),
          }),
        },
      })
      function request(url: string, method = "GET") {
        let out: Promise<Response> | undefined
        listener({
          request: new Request(new URL(url.startsWith("/") ? path + url.slice(1) : url, origin), {
            method,
          }),
          respondWith: (p) => {
            out = p
          },
        })
        return out
      }
      await request("/")
      await request("/_next/static/main.js")
      online = false
      assert.equal(await (await request("/"))?.text(), "offline copy")
      assert.equal(await (await request("/_next/static/main.js"))?.text(), "offline copy")
      assert.equal(request("/api/state"), undefined)
      assert.equal(request("/api/state", "PUT"), undefined)
      assert.equal(request("/?profile=1"), undefined)
      assert.equal(request("https://elsewhere.test/client.js"), undefined)
      if (path !== "/") assert.equal(request(origin + "/other/client.js"), undefined)
    },
  )
