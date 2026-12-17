import { grade, summarize } from "./GPAEngine"
import { solve } from "./GradeCalculator"
import { round } from "./GradingRules"
import { direct, type State } from "./model"
import { optimize, type Aim, type Choice } from "./Optimizer"
export function retakes(s: State, target: number, aim: Aim) {
  const r = s.rules,
    base = summarize(s.courses, s.terms, r)
  const groups = base.rows
    .map((e) => {
      const c = e.c
      const group: Choice[] = [
        { c, gain: 0, letter: e.letter, work: 0, requirement: [], risk: 0, count: 0, cr: 0 },
      ]
      for (const b of [...r.bands].reverse()) {
        if (b.points <= e.points!) continue
        const req = solve({ ...c, parts: direct(null) }, r, b.min, c.cap)[0]
        if (!req) continue
        const g = grade({ ...c, parts: direct(req[0]) }, r)
        if (group.some((x) => x.letter === g.letter)) continue
        group.push({
          c,
          letter: g.letter,
          requirement: req,
          gain: round((g.points! - e.points!) * c.credits),
          work: (req[0] - e.ten! + 10) * c.difficulty,
          risk: c.difficulty * req[0],
          cr: c.credits,
          count: 1,
        })
      }
      return group
    })
    .filter((g) => g.length > 1)
    .sort((a, b) => b.at(-1)!.gain - a.at(-1)!.gain)
  return { ...optimize(groups, aim, target, base.credits, r.gpaDigits, base.weighted), groups, base }
}
