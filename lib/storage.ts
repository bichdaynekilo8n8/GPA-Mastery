import { state, type State } from "./model"
export function decompose(s: State) {
  const { name, rules, terms, goals, program, scholarship, courses, events, scenarios } = s
  const wrap = (value: unknown) => [{ id: "main", value }]
  return {
    university: wrap(rules.school),
    policy: wrap(rules),
    program: wrap(program),
    student: wrap(name),
    goal: wrap(goals),
    scholarship: wrap(scholarship),
    semester: terms.map((value) => ({ id: value.id, value })),
    course: [
      ...new Map(
        courses.map((c) => [c.code, { id: c.code, value: { code: c.code, name: c.name } }]),
      ).values(),
    ],
    enrollment: courses.map(({ parts: _parts, ...value }) => ({ id: value.id, value })),
    assessment: courses.flatMap((c) =>
      c.parts.map(({ score: _score, ...p }, idx) => ({
        id: c.id + ":" + idx,
        value: { parent: c.id, idx, ...p },
      })),
    ),
    grade: courses.flatMap((c) =>
      c.parts.map(({ score }, idx) => ({ id: c.id + ":" + idx, value: score })),
    ),
    schedule: events.map((value) => ({ id: value.id, value })),
    scenario: scenarios.map((value) => ({ id: value.id, value })),
  }
}
type Rows = ReturnType<typeof decompose>
export const tables = [
  "student",
  "university",
  "policy",
  "program",
  "goal",
  "scholarship",
  "semester",
  "course",
  "enrollment",
  "assessment",
  "grade",
  "schedule",
  "scenario",
] as const
export function assemble(rows: Rows) {
  const scores = new Map(rows.grade.map((g) => [g.id, g.value]))
  const by = new Map<string, State["courses"][number]["parts"]>()
  for (const {
    id,
    value: { parent, idx, ...p },
  } of rows.assessment) {
    const a = by.get(parent) ?? []
    a[idx] = { ...p, score: scores.get(id) ?? null }
    by.set(parent, a)
  }
  return state.parse({
    version: 1,
    name: rows.student[0].value,
    rules: rows.policy[0].value,
    program: rows.program[0].value,
    goals: rows.goal[0].value,
    scholarship: rows.scholarship[0].value,
    terms: rows.semester.map((r) => r.value),
    courses: rows.enrollment.map((r) => ({ ...r.value, parts: by.get(r.id) })),
    events: rows.schedule.map((r) => r.value),
    scenarios: rows.scenario.map((r) => r.value),
  })
}
export async function read(db: D1Database, user: string) {
  const [header, ...data] = await db.batch<{ revision: number; id: string; body: string }>([
    db.prepare("SELECT revision FROM accounts WHERE owner=?").bind(user),
    ...tables.map((t) =>
      db.prepare("SELECT id,body FROM " + t + " WHERE owner=? ORDER BY position").bind(user),
    ),
  ])
  const revision = header.results[0]?.revision ?? 0
  return {
    revision,
    data: revision
      ? assemble(
          Object.fromEntries(
            tables.map((t, i) => [
              t,
              data[i].results.map((row) => ({ id: row.id, value: JSON.parse(row.body) })),
            ]),
          ) as Rows,
        )
      : null,
  }
}
export async function save(db: D1Database, user: string, s: State, revision: number) {
  const token = crypto.randomUUID(),
    rows = decompose(s)
  const start = db
    .prepare("INSERT OR IGNORE INTO accounts(owner,revision,token) VALUES (?,0,'')")
    .bind(user)
  const cas = db
    .prepare("UPDATE accounts SET revision=revision+1,token=? WHERE owner=? AND revision=?")
    .bind(token, user, revision)
  const auth = " EXISTS(SELECT 1 FROM accounts WHERE owner=? AND token=?)"
  const ops = tables.flatMap((t) => [
    db.prepare("DELETE FROM " + t + " WHERE owner=? AND" + auth).bind(user, user, token),
    db
      .prepare(
        "INSERT INTO " +
          t +
          " (owner,id,body,position) SELECT ?, json_extract(value,'$.id'), coalesce(json_extract(value,'$.body'),'null'), CAST(key AS INT) FROM json_each(?) WHERE" +
          auth,
      )
      .bind(
        user,
        JSON.stringify(rows[t].map((x) => ({ id: x.id, body: JSON.stringify(x.value) }))),
        user,
        token,
      ),
  ])
  const result = await db.batch([start, cas, ...ops])
  return result[1].meta.changes === 1
}
