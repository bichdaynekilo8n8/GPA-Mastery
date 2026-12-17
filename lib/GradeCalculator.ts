import { grade } from "./GPAEngine"
import type { Course, Rule } from "./model"
import { round } from "./GradingRules"
export function fill(c: Course, value: number | number[]): Course {
  let i = 0
  return {
    ...c,
    parts: c.parts.map((p) =>
      p.score === null ? { ...p, score: Array.isArray(value) ? value[i++] : value } : p,
    ),
  }
}
export const unknown = (c: Course) => c.parts.filter((p) => p.score === null)
export const bounds = (c: Course, r: Rule, cap = 10) =>
  [0, cap].map((x) =>
    grade(
      fill(
        c,
        unknown(c).map(() => x),
      ),
      r,
    ),
  )
export function solve(c: Course, r: Rule, target: number, cap = 10, requirePass = true) {
  const parts = unknown(c)
  const lower = parts.map((p) => (requirePass ? Math.ceil(Math.max(p.floor, r.floor) * 100 - 1e-7) : 0))
  const max = Math.floor(cap * 100 + 1e-7)
  const valid = (x: number[]) => {
    const g = grade(
      fill(
        c,
        x.map((n) => n / 100),
      ),
      r,
    )
    return (!requirePass || g.pass) && g.ten !== null && g.ten >= target
  }
  function least(test: (n: number) => boolean) {
    let lo = 0,
      hi = max
    while (lo < hi) {
      const m = (lo + hi) >> 1
      if (test(m)) hi = m
      else lo = m + 1
    }
    return lo
  }
  if (lower.some((x) => x > max) || !valid(parts.map(() => max))) return []
  const even = least((n) => valid(lower.map((x) => Math.max(x, n))))
  const rows = [lower.map((x) => Math.max(x, even))]
  if (parts.length > 1)
    for (let i = 0; i < Math.min(parts.length, 4); i++) {
      const a = rows[0].map((x, k) => (k === i ? x : Math.min(max, x + 75)))
      a[i] = least((n) => valid(a.map((x, k) => (k === i ? Math.max(n, lower[k]) : x))))
      a[i] = Math.max(a[i], lower[i])
      if (!rows.some((b) => b.join() === a.join())) rows.push(a)
    }
  return rows.map((row) => row.map((n) => round(n / 100)))
}
