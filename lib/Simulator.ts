import { fill, unknown } from "./GradeCalculator"
import { pending, summarize } from "./GPAEngine"
import type { Course, Rule, Term } from "./model"
export function simulate(
  courses: Course[],
  terms: Term[],
  r: Rule,
  kind: "min" | "max" | "expected" = "expected",
) {
  const projected = courses.map((c) => {
    if (!pending(c)) return c
    const x = kind === "min" ? 0 : kind === "max" ? c.cap : Math.min(c.cap, c.expected)
    return fill(
      c,
      unknown(c).map(() => x),
    )
  })
  return summarize(projected, terms, r)
}
