import { env } from "cloudflare:workers"
import { identity, trusted, reply, type Env } from "@/lib/server"
export async function POST(req: Request) {
  const user = identity(req)
  if (!user || !trusted(req)) return reply({}, 403)
  const e = env as unknown as Env
  try {
    const { kind, question, facts } = (await req.json()) as Record<string, string>
    if (!["advisor", "qldt"].includes(kind)) return reply({}, 400)
    const url = kind === "qldt" ? e.QLDT_URL : e.ADVISOR_URL,
      key = kind === "qldt" ? e.QLDT_TOKEN : e.ADVISOR_TOKEN
    if (!url || !key || new URL(url).protocol !== "https:") return reply({}, 503)
    const res = await fetch(url, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(15000),
      headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify(
        kind === "qldt"
          ? { subject: user }
          : {
              question: question.slice(0, 500),
              facts: facts.slice(0, 4000),
              instruction:
                "Diễn giải tiếng Việt. Chỉ dùng số liệu và quy chế trong facts, không dự đoán xác suất.",
            },
      ),
    })
    if (!res.ok) return reply({}, 502)
    const payload = (await res.json()) as { courses: unknown[]; message: string }
    return reply(
      kind === "qldt" ? { courses: payload.courses } : { message: payload.message?.slice(0, 4000) },
    )
  } catch {
    return reply({}, 502)
  }
}
