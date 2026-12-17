import { env } from "cloudflare:workers"
import { identity, trusted, reply, config, type Env } from "@/lib/server"
import { read, save } from "@/lib/storage"
import { state } from "@/lib/model"
export const dynamic = "force-dynamic"
const e = env as unknown as Env
export async function GET(req: Request) {
  const user = identity(req)
  if (!user) return reply({ local: true }, 401)
  try {
    return reply({ user, ...config(e), ...(await read(e.DB, user)) })
  } catch {
    return reply({ error: "read" }, 503)
  }
}
export async function PUT(req: Request) {
  const user = identity(req)
  if (!user || !trusted(req)) return reply({}, 403)
  try {
    const raw = await req.text()
    if (raw.length > 850000) return reply({}, 413)
    const input = JSON.parse(raw),
      parsed = state.safeParse(input.data)
    if (
      input.owner !== user ||
      !parsed.success ||
      !Number.isSafeInteger(input.revision) ||
      input.revision < 0
    )
      return reply({}, 400)
    const ok = await save(e.DB, user, parsed.data, input.revision)
    return reply({ ok }, ok ? 200 : 409)
  } catch {
    return reply({}, 503)
  }
}
