export type Env = {
  DB: D1Database
  ADVISOR_URL?: string
  ADVISOR_TOKEN?: string
  QLDT_URL?: string
  QLDT_TOKEN?: string
}
export function identity(req: Request) {
  if (typeof __SITES_IDENTITY__ === "undefined" || !__SITES_IDENTITY__) return null
  return req.headers.get("oai-authenticated-user-id")
}
export function trusted(req: Request) {
  return (
    req.headers.get("origin") === new URL(req.url).origin &&
    req.headers.get("content-type")?.split(";")[0] === "application/json" &&
    req.headers.get("X-GPA") === "1"
  )
}
export function reply(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" },
  })
}
export const config = (e: Env) => ({
  advisor: !!(e.ADVISOR_URL && e.ADVISOR_TOKEN),
  qldt: !!(e.QLDT_URL && e.QLDT_TOKEN),
})
