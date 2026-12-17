import { z } from "zod"
const str = z.string().trim().max(160),
  text = str.min(1, "Không được để trống"),
  score = z.number().min(0).max(10),
  gp = z.number().min(0).max(4),
  credits = z.number().int().positive().max(250),
  id = text.regex(/^[a-zA-Z0-9_-]+$/),
  code = text.max(36).transform((v) => v.toUpperCase())
export const assessment = z.object({
  name: text,
  weight: z.number().positive().max(100),
  score: score.nullable(),
  floor: score,
})
export const modes = {
  regular: "Tính GPA",
  pass: "Đạt / không đạt",
  exempt: "Miễn • R",
  reserve: "Bảo lưu có điểm",
  defer: "Hoãn thi • I",
  excluded: "Ngoài GPA",
  plan: "Dự kiến",
}
export const course = z
  .object({
    id,
    term: id,
    code,
    name: text,
    credits,
    group: text,
    elective: z.boolean(),
    pre: str,
    mode: z.enum(["regular", "pass", "exempt", "reserve", "defer", "excluded", "plan"]),
    difficulty: z.number().int().min(1).max(5),
    parts: z.array(assessment).min(1).max(100),
    cap: score,
    expected: score,
    fee: z.number().nonnegative().max(1e10),
    hours: z.number().nonnegative().max(1000),
  })
  .refine(
    (c) => Math.abs(c.parts.reduce((a, b) => a + b.weight, 0) - 100) < 1e-7,
    "Tổng trọng số phải bằng 100%",
  )
const term = z.object({
  id,
  year: z.number().int().min(1900).max(2200),
  n: z.number().int().min(1).max(6),
})
export const policy = z
  .object({
    school: text,
    source: str,
    decimals: z.number().int().min(0).max(2),
    gpaDigits: z.number().int().min(1).max(3),
    pass: score,
    passOnly: score,
    floor: score,
    replace: z.enum(["ute", "best", "last"]),
    bands: z
      .array(z.object({ letter: text.max(5), min: score, points: gp.multipleOf(0.01) }))
      .min(2)
      .max(16),
    ranks: z
      .array(z.object({ name: text, min: gp }))
      .min(2)
      .max(12),
  })
  .refine(
    (r) =>
      r.bands.at(-1)?.letter === "F" &&
      r.bands.at(-1)?.min === 0 &&
      r.bands.at(-1)?.points === 0 &&
      r.bands.every((b, i) => !i || (b.min < r.bands[i - 1].min && b.points <= r.bands[i - 1].points)) &&
      new Set(r.bands.map((b) => b.letter)).size === r.bands.length &&
      r.ranks.at(-1)?.min === 0 &&
      r.ranks.every((b, i) => !i || b.min < r.ranks[i - 1].min),
    "Sắp ngưỡng giảm dần, điểm hệ 4 không tăng, cuối bảng phải là F = 0 và hạng cuối từ 0.",
  )
export const event = z.object({
  id,
  title: text,
  when: text.refine((t) => Number.isFinite(Date.parse(t)), "Sai ngày"),
  type: z.enum(["Thi", "Deadline", "Lịch học", "Ôn tập"]),
  code: str,
  note: str,
  done: z.boolean(),
})
const program = z.object({
  name: text,
  total: credits,
  elective: z.number().int().nonnegative().max(250),
  capacity: credits,
  termsLeft: z.number().int().min(1).max(30),
  prereqs: str,
  conduct: z.number().min(0).max(100).nullable(),
  discipline: z.boolean(),
  outputs: z.boolean(),
  retaken: z.number().int().min(0).max(250),
})
const scholarship = z.object({
  name: text,
  gpa: gp,
  credits,
  conduct: z.number().min(0).max(100),
  noFail: z.boolean(),
  other: str,
  confirmed: z.boolean(),
})
const goals = z.object({
  semester: gp,
  cumulative: gp,
  graduation: gp,
  hours: z.number().min(0).max(168),
})
const enrollments = z
  .array(course)
  .max(600)
  .refine(
    (a) =>
      new Set(a.map((c) => c.term + "|" + c.code)).size === a.length &&
      new Set(a.map((c) => c.id)).size === a.length &&
      new Set(a.map((c) => c.code)).size === new Set(a.map((c) => c.code + "|" + c.credits)).size,
    "Trùng môn cùng kỳ, trùng định danh hoặc số TC không khớp giữa các lần học.",
  )
export const state = z
  .object({
    version: z.literal(1),
    name: text,
    rules: policy,
    program,
    scholarship,
    goals,
    terms: z.array(term).min(1).max(80),
    courses: enrollments,
    events: z.array(event).max(750),
    scenarios: z
      .array(z.object({ id, name: text, courses: enrollments, terms: z.array(term).min(1).max(80) }))
      .max(40),
  })
  .refine(
    (s) =>
      [s.terms, s.events, s.scenarios].every((a) => new Set(a.map((v) => v.id)).size === a.length) &&
      [s, ...s.scenarios].every(
        (d) =>
          new Set(d.terms.map((t) => t.year + "-" + t.n)).size === d.terms.length &&
          new Set(d.terms.map((t) => t.id)).size === d.terms.length &&
          d.courses.every((c) => d.terms.some((t) => t.id === c.term)),
      ) &&
      s.program.elective <= s.program.total,
    "Kiểm tra lại mã, học kỳ trùng hoặc số tín chỉ tự chọn.",
  )
export type Course = z.infer<typeof course>
export type Rule = z.infer<typeof policy>
export type State = z.infer<typeof state>
export type Term = State["terms"][number]
export type Schedule = State["events"][number]
export const uid = () => crypto.randomUUID()
export const termKey = (t: Term) => t.year * 10 + t.n
export const termName = (t: Term) => "Học kỳ " + t.n + " • " + t.year + " – " + (t.year + 1)
export const ordered = (terms: Term[]) => [...terms].sort((a, b) => termKey(a) - termKey(b))
export const normal = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replaceAll("đ", "d")
export const blank = (term: string): Course => ({
  id: uid(),
  term,
  code: "",
  name: "",
  credits: 3,
  group: "Chuyên ngành",
  mode: "regular",
  pre: "",
  elective: false,
  difficulty: 3,
  cap: 10,
  expected: 8,
  fee: 0,
  hours: 0,
  parts: ["Thường xuyên", "Giữa kỳ", "Cuối kỳ"].map((name, i) => ({
    name,
    score: null,
    weight: [20, 30, 50][i],
    floor: 0,
  })),
})
export const direct = (score: number | null) => [{ name: "Tổng kết", weight: 100, score, floor: 0 }]
export const list = (s: string) =>
  s
    .toUpperCase()
    .split(/[,;\s]+/)
    .filter(Boolean)
