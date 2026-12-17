import { termKey, type Course, type Rule, type Term } from "./model"
import { round } from "./GradingRules"
export const counted = (c: Course) => ["regular", "reserve"].includes(c.mode)
export function grade(c: Course, r: Rule) {
  const pending = { ten: null, points: null, pass: false, letter: "X", below: false }
  if (c.mode === "exempt") return { ...pending, pass: true, letter: "R" }
  if (c.mode === "defer" || c.mode === "plan")
    return { ...pending, letter: c.mode === "defer" ? "I" : "–" }
  if (!c.parts.length || Math.abs(c.parts.reduce((a, b) => a + b.weight, 0) - 100) > 1e-7)
    throw Error("Tổng trọng số phải bằng 100%")
  const below = c.parts.some((p) => p.score !== null && p.score < Math.max(p.floor, r.floor))
  if (c.parts.some((p) => p.score === null)) return { ...pending, below }
  const ten = round(c.parts.reduce((a, p) => a + p.weight * p.score!, 0) / 100, r.decimals)
  const band = r.bands.find((b) => ten >= b.min)!
  const pass = !below && (c.mode === "pass" ? ten >= r.passOnly : ten >= r.pass && band.letter !== "F")
  const points = counted(c) ? (pass ? band.points : 0) : null
  return { ten, points, pass, letter: pass ? (c.mode === "pass" ? "P" : band.letter) : "F", below }
}
export type Entry = ReturnType<typeof grade> & { c: Course }
export const pending = (c: Course) => counted(c) && c.parts.some((p) => p.score === null)
export function entries(courses: Course[], terms: Term[], r: Rule) {
  const order = new Map(terms.map((t) => [t.id, termKey(t)]))
  const map = new Map<string, Entry>()
  for (const c of [...courses].sort(
    (a, b) => (order.get(a.term) ?? Infinity) - (order.get(b.term) ?? Infinity),
  )) {
    const g = grade(c, r)
    if (g.ten === null && !g.pass) continue
    const old = map.get(c.code)
    if (
      old &&
      (r.replace === "best" || (r.replace === "ute" && old.pass)) &&
      ((old.pass && !g.pass) ||
        (old.pass === g.pass && (old.points ?? -1) > (g.points ?? -1)) ||
        (old.pass === g.pass && old.points === g.points && (old.ten ?? 0) > (g.ten ?? 0)))
    )
      continue
    map.set(c.code, { ...g, c })
  }
  return [...map.values()]
}
export function summarize(courses: Course[], terms: Term[], r: Rule) {
  const all = entries(courses, terms, r),
    rows = all.filter((e) => e.points !== null)
  const sum = (f: (e: Entry) => number) => all.reduce((a, e) => a + f(e) * e.c.credits, 0)
  const credits = sum((e) => +(e.points !== null)),
    weighted = sum((e) => e.points ?? 0)
  return {
    all,
    rows,
    credits,
    weighted,
    passed: sum((e) => +e.pass),
    failed: sum((e) => +!e.pass),
    gpa: credits ? round(weighted / credits, r.gpaDigits) : null,
    ten: credits ? round(sum((e) => (e.points !== null ? e.ten! : 0)) / credits, 2) : null,
  }
}
export type Summary = ReturnType<typeof summarize>
export const scope = (courses: Course[], terms: Term[], id: string, only = false) => {
  const keys = terms
    .filter((t) => (only ? t.id === id : termKey(t) <= termKey(terms.find((t) => t.id === id)!)))
    .map((t) => t.id)
  return courses.filter((c) => keys.includes(c.term))
}
