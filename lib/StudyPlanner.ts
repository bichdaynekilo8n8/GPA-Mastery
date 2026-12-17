import { bounds, solve, unknown, fill } from "./GradeCalculator"
import { summarize, pending, grade } from "./GPAEngine"
import { round } from "./GradingRules"
import type { State, Schedule } from "./model"
export const days = (e: Schedule, now: number) => Math.ceil((+new Date(e.when) - now) / 86400000)
export const upcoming = (s: State) =>
  s.events.filter((e) => !e.done).sort((a, b) => a.when.localeCompare(b.when))
export function priorities(s: State, now: number) {
  const events = upcoming(s),
    pendingList = s.courses.filter(pending)
  const projected = summarize(
    s.courses.map((c) => (pending(c) ? fill(c, Math.min(c.cap, c.expected)) : c)),
    s.terms,
    s.rules,
  )
  const rows = pendingList
    .map((c) => {
      const due = events.find((e) => e.code === c.code),
        left = due ? days(due, now) : 30
      const [, max] = bounds(c, s.rules, c.cap)
      const target =
        [...s.rules.bands].reverse().find((b) => b.letter !== "F" && b.points >= s.goals.semester) ??
        s.rules.bands[0]
      const need = solve(c, s.rules, target.min, c.cap)[0],
        pass = solve(c, s.rules, s.rules.pass, c.cap)[0]
      const avg = (row: number[] | undefined) => (row ? Math.max(...row) : null)
      const expected = grade(fill(c, Math.min(c.cap, c.expected)), s.rules).ten!
      const next = s.rules.bands.filter((b) => b.min > expected && b.min <= max.ten!).at(-1)
      const gain = c.credits / Math.max(1, projected.credits)
      const risk = !pass ? 3 : (avg(pass) ?? 0) >= 7 ? 2 : !need ? 1.5 : 1
      const effort =
        ((avg(need) ?? avg(pass) ?? 10) + c.difficulty * 1.5) *
        gain *
        risk *
        (1 + 7 / Math.max(1, left)) *
        (next ? 1 + 1 / (1 + next.min - expected) : 1)
      return {
        c,
        due,
        left,
        risk,
        gain,
        effort,
        target,
        pass: avg(pass),
        need: avg(need),
        next,
        gap: next ? round(next.min - expected, 2) : null,
        unknown: unknown(c).length,
      }
    })
    .sort((a, b) => b.effort - a.effort)
  const total = rows.reduce((a, b) => a + b.effort, 0)
  let allocated = 0,
    sum = 0
  return rows.map((x) => {
    sum += x.effort
    const t = round((s.goals.hours * sum) / total, 1),
      hours = round(t - allocated, 1)
    allocated = t
    return { ...x, hours }
  })
}
