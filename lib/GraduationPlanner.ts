import { summarize, type Summary } from "./GPAEngine"
import { rank, round } from "./GradingRules"
import { list, type State } from "./model"
export function graduation(s: State, summary = summarize(s.courses, s.terms, s.rules)) {
  const p = s.program,
    done = summary.all.filter((e) => e.pass),
    codes = new Set(done.map((e) => e.c.code))
  const elective = done.reduce((n, e) => n + (e.c.elective ? e.c.credits : 0), 0)
  const missing = [
    ...new Set([...list(p.prereqs), ...s.courses.filter((c) => !c.elective).map((c) => c.code)]),
  ].filter((k) => !codes.has(k))
  const requiredLeft = Math.max(0, p.total - p.elective - (summary.passed - elective)),
    electiveLeft = Math.max(0, p.elective - elective),
    left = requiredLeft + electiveLeft
  const blocked = s.courses.filter((c) => !codes.has(c.code) && list(c.pre).some((k) => !codes.has(k)))
  const reduced = s.rules.replace === "ute" && (p.discipline || p.retaken > p.total * 0.05)
  const repeats = summary.rows
    .filter((e) => !e.pass && !e.c.elective)
    .reduce((n, e) => n + e.c.credits, 0)
  const planned = Math.max(requiredLeft, repeats) + electiveLeft
  const route = []
  let balance = planned
  for (let i = 0; i < p.termsLeft && balance; i++) {
    const cr = Math.min(p.capacity, Math.ceil(balance / (p.termsLeft - i)))
    balance -= cr
    const required = needed(
      s.goals.graduation,
      { ...summary, credits: summary.credits - repeats },
      planned,
    )
    const mean = Math.min(s.rules.bands[0].points, Math.max(s.rules.bands.at(-2)!.points, required ?? 0))
    const projected = round(
      (summary.weighted + (planned - balance) * mean) /
        (summary.credits + Math.max(0, planned - balance - repeats)),
      s.rules.gpaDigits,
    )
    route.push({ cr, mean, projected })
  }
  const projected = route.at(-1)?.projected ?? summary.gpa
  const i = s.rules.ranks.findIndex((r) => r.name === rank(projected, s.rules))
  const level =
    (reduced && i >= 0 && i < 2 ? s.rules.ranks[i + 1]?.name : null) ?? rank(projected, s.rules)
  return {
    left,
    repeats,
    requiredLeft,
    electiveLeft,
    blocked,
    missing,
    route,
    balance,
    level,
    elective,
    reduced,
  }
}
export function needed(target: number, base: Summary, add: number) {
  return add > 0 ? Math.max(0, (target * (base.credits + add) - base.weighted) / add) : null
}
export function scholarship(s: State, term: Summary) {
  const a = s.scholarship
  return [
    [term.gpa !== null && term.gpa >= a.gpa, "GPA học kỳ ≥ " + a.gpa],
    [term.passed >= a.credits, "Đạt ít nhất " + a.credits + " tín chỉ"],
    [s.program.conduct !== null && s.program.conduct >= a.conduct, "Rèn luyện ≥ " + a.conduct],
    ...(a.noFail ? [[!term.failed, "Không có môn trượt"]] : []),
    ...(a.other ? [[a.confirmed, a.other]] : []),
  ] as [boolean, string][]
}
