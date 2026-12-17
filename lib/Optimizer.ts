import { bounds, fill, solve, unknown } from "./GradeCalculator"
import { grade, pending, scope, summarize } from "./GPAEngine"
import { graduation, needed } from "./GraduationPlanner"
import { round } from "./GradingRules"
import { direct, ordered, type Course, type State } from "./model"
export const objectives = {
  effort: "Ít công sức",
  safety: "An toàn nhất",
  peak: "GPA cao nhất",
  count: "Ít môn nhất",
  credits: "Ít tín chỉ nhất",
}
export type Aim = keyof typeof objectives
export type Goal = "semester" | "cumulative" | "graduation"
export type Choice = {
  c: Course
  letter: string
  requirement: number[]
  gain: number
  work: number
  risk: number
  count: number
  cr: number
}
type Path = { points: number; cost: number; choices: Choice[] }
export function optimize(
  groups: Choice[][],
  aim: Aim,
  target: number,
  denom: number,
  digits: number,
  minimum: number,
) {
  const cost = (v: Choice) =>
    aim === "count" ? v.count : aim === "credits" ? v.cr : aim === "safety" ? v.risk : v.work
  const best = groups.map((opts) => opts.reduce((a, b) => (b.gain > a.gain ? b : a)))
  const peak: Path = {
    points: round(minimum + best.reduce((a, b) => a + b.gain, 0)),
    cost: best.reduce((a, b) => a + cost(b), 0),
    choices: best,
  }
  const value = (p: Path) => (denom ? round(p.points / denom, digits) : null)
  const possible = denom > 0 && value(peak)! >= target
  const convert = (p: Path) => ({ ...p, gpa: value(p) })
  if (!possible || groups.length > 60)
    return { possible, peak: convert(peak), paths: [convert(peak)], limited: groups.length > 60 }
  let map = new Map<number, Path[]>([[minimum, [{ points: minimum, cost: 0, choices: [] }]]])
  let limited = false
  for (const group of groups) {
    const next = new Map<number, Path[]>()
    for (const paths of map.values())
      for (const p of paths)
        for (const o of group) {
          const points = round(p.points + o.gain),
            score = p.cost + cost(o)
          const list = next.get(points) ?? []
          if (list.length === 3 && score >= list[2].cost) continue
          list.push({ points, cost: score, choices: p.choices.concat(o) })
          list.sort((a, b) => a.cost - b.cost)
          next.set(points, list.slice(0, 3))
        }
    map = next
    if (map.size > 3000) {
      limited = true
      break
    }
  }
  if (limited) return { possible, peak: convert(peak), paths: [convert(peak)], limited }
  const paths = [...map.values()].flat().filter((p) => value(p)! >= target)
  paths.sort((a, b) =>
    aim === "peak" ? b.points - a.points || a.cost - b.cost : a.cost - b.cost || b.points - a.points,
  )
  return { possible, peak: convert(peak), paths: paths.slice(0, 3).map(convert), limited }
}
export function plan(s: State, term: string, goal: Goal, aim: Aim, target = s.goals[goal]) {
  const r = s.rules,
    terms = s.terms
  const pool = goal === "graduation" ? s.courses : scope(s.courses, terms, term, goal === "semester")
  const items = pool.map((c) =>
    goal === "graduation" && c.mode === "plan" ? { ...c, mode: "regular" as const } : c,
  )
  const base = summarize(items, terms, r)
  const history = summarize(s.courses, s.terms, r)
  const tasks = [
    ...new Map(
      ordered(terms)
        .flatMap((t) => items.filter((c) => c.term === t.id && pending(c)))
        .map((c) => [c.code, c]),
    ).values(),
  ]
  // An outstanding compulsory failure must be replaced, not counted again as fresh credits.
  if (goal === "graduation") {
    for (const old of base.rows)
      if (!old.pass && !old.c.elective && !tasks.some((c) => c.code === old.c.code))
        tasks.push({ ...old.c, term: "__future", parts: direct(null) })
  }
  const done = base.rows
  let denominator = base.credits,
    repeat = 0,
    replacedPoints = 0
  const groups = tasks.map((c) => {
    const old = done.find((e) => e.c.code === c.code)
    const orig = (old?.points ?? 0) * (old?.c.credits ?? 0)
    const same = items.filter((x) => x.code === c.code && (c.term === "__future" || x.id !== c.id))
    const avg = history.rows.filter((e) => e.c.group === c.group)
    const prior = avg.length
      ? avg.reduce((a, b) => a + b.ten!, 0) / avg.length
      : (history.ten ?? c.expected)
    const options: Choice[] = []
    const max = bounds(c, r, c.cap)[1]
    for (const b of [...r.bands].reverse()) {
      const req = b.letter === "F" ? unknown(c).map(() => 0) : solve(c, r, b.min, c.cap)[0]
      if (!req) continue
      const final = fill(c, req),
        g = grade(final, r)
      const effective = summarize([...same, final], terms, r)
      const gain = round(effective.weighted - orig)
      if (options.some((o) => o.gain === gain && o.letter === g.letter)) continue
      const neededScore = Math.max(0, ...req)
      const count = +(neededScore > c.expected)
      options.push({
        c,
        letter: g.letter,
        requirement: req,
        gain,
        work: neededScore ** 2 * c.difficulty * (1 + Math.max(0, neededScore - prior) / 10),
        risk:
          (neededScore / Math.max(0.01, c.cap)) ** 4 * c.difficulty +
          (g.pass ? 0 : 1000) +
          (max.below ? 10 : 0),
        count,
        cr: count * c.credits,
      })
    }
    denominator += c.credits - (old?.c.credits ?? 0)

    if (old) {
      repeat += old.c.credits
      replacedPoints += orig
    }
    const passing = options.filter((o) => o.letter !== "F")
    return passing.length ? passing : options
  })
  // Reserve each named task's credits once, even when its cap prevents a pass.
  // Its grade is already in groups. An additional anonymous A would inflate the ceiling.
  const projected = [...items, ...tasks.filter((c) => c.term === "__future")].map((c) =>
    pending(c) ? { ...c, mode: "exempt" as const } : c,
  )
  const left = goal === "graduation" ? graduation(s, summarize(projected, terms, r)).left : 0
  const future = left * Math.min(4, r.bands[0].points)
  const required = needed(
    target,
    { ...base, credits: base.credits - repeat, weighted: base.weighted - replacedPoints },
    denominator + left - base.credits + repeat,
  )
  const result = optimize(groups, aim, target, denominator + left, r.gpaDigits, base.weighted + future)
  const blocked =
    goal === "graduation" && groups.some((options) => options.every((o) => o.letter === "F"))
  return {
    ...result,
    base,
    required,
    add: denominator + left - base.credits,
    repeat,
    left,
    future,
    tasks,
    blocked,
    minimum:
      denominator + left
        ? round(
            (base.weighted + groups.reduce((a, b) => a + Math.min(...b.map((x) => x.gain)), 0)) /
              (denominator + left),
            r.gpaDigits,
          )
        : null,
  }
}
