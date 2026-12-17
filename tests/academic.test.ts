import { retakes } from "../lib/RetakePlanner"
import { test } from "node:test"
import assert from "node:assert/strict"
import { initial } from "../lib/demo"
import { blank, course, direct, policy, state, type Course } from "../lib/model"
import { grade, summarize, scope } from "../lib/GPAEngine"
import { ute, extended, rank } from "../lib/GradingRules"
import { fill, solve, bounds } from "../lib/GradeCalculator"
import { simulate } from "../lib/Simulator"
import { plan } from "../lib/Optimizer"
import { graduation, scholarship } from "../lib/GraduationPlanner"
import { priorities } from "../lib/StudyPlanner"
import { advise } from "../lib/AIAdvisor"
import { parseText, preview, sheet } from "../lib/ImportExport"
const terms = [
  { id: "a", year: 2025, n: 1 },
  { id: "b", year: 2025, n: 2 },
]
function c(score: number | null, credits = 3, code = "X", term = "a"): Course {
  return { ...blank(term), code, name: "Môn " + code, credits, parts: direct(score) }
}
const summary = (xs: Course[]) => summarize(xs, terms, ute)
const user = (...courses: Course[]) => ({ ...initial(false), terms, courses })
for (const [score, letter] of [
  [0, "F"],
  [3.94, "F"],
  [3.95, "D"],
  [5.45, "C"],
  [6.95, "B"],
  [8.44, "B"],
  [8.45, "A"],
  [10, "A"],
] as const)
  test("QĐ 475 và TT08 · " + score, () => assert.equal(grade(c(score), ute).letter, letter))
test("mốc 3.20 và 3.60", () => {
  assert.equal(rank(3.2, ute), "Giỏi")
  assert.equal(rank(3.6, ute), "Xuất sắc")
})
test("hệ mở rộng không thay UTE", () => {
  assert.equal(grade(c(8.1), extended).letter, "B+")
  assert.equal(grade(c(9.5), extended).letter, "A+")
  assert.equal(ute.bands.length, 5)
  assert.ok(!policy.safeParse({ ...ute, bands: [...ute.bands].reverse() }).success)
})
test("không có điểm, không chia 0", () => {
  assert.equal(summary([]).gpa, null)
  assert.equal(summary([c(null)]).ten, null)
  assert.equal(summary([c(0)]).gpa, 0)
})
test("20, 30, 50 và làm tròn trước đổi hệ", () => {
  const x = fill(blank("a"), [9, 8, 8.5])
  assert.equal(grade(x, ute).ten, 8.5)
  assert.equal(grade(x, ute).points, 4)
})
test("ngoài biên, sai trọng số", () => {
  for (const n of [-0.1, 10.01]) assert.ok(!course.safeParse(c(n)).success)
  const x = c(8)
  x.parts[0].weight = 99
  assert.throws(() => grade(x, ute))
  assert.ok(!course.safeParse(x).success)
})
test("điểm sàn toàn trường và riêng môn", () => {
  const x = fill(blank("a"), [0, 10, 10])
  x.parts[0].floor = 1
  assert.equal(grade(x, ute).letter, "F")
  assert.equal(grade(c(5), { ...ute, floor: 6 }).points, 0)
})
test("tính tay 3×4 + 2×3 + 1×0 trên 6 TC", () => {
  const x = summary([c(9), c(8, 2, "Y"), c(3, 1, "Z")])
  assert.equal(x.gpa, 3)
  assert.equal(x.ten, 7.67)
  assert.equal(x.passed, 5)
  assert.equal(x.failed, 1)
})
test("học lại sau F lấy lần cuối, cải thiện lấy cao nhất", () => {
  const x = [c(2), c(8, 3, "X", "b")]
  assert.equal(summary(x).credits, 3)
  assert.equal(summary(x).gpa, 3)
  x[0] = c(9)
  assert.equal(summary(x).gpa, 4)
  assert.equal(summarize(x, terms, { ...ute, replace: "last" }).gpa, 3)
  assert.equal(summary(scope(x, terms, "b", true)).gpa, 3)
})
test("R P I học phần ngoài GPA và bảo lưu", () => {
  const rows: Course[] = [
    { ...c(null), mode: "exempt" },
    { ...c(5, 1, "Y"), mode: "pass" },
    { ...c(4, 2, "Z"), mode: "defer" },
    { ...c(8, 2, "K"), mode: "excluded" },
    { ...c(8, 1, "W"), mode: "reserve" },
  ]
  const out = summary(rows)
  assert.equal(out.passed, 7)
  assert.equal(out.credits, 1)
  assert.equal(out.gpa, 3)
  assert.equal(grade({ ...rows[1], parts: direct(4.9) }, ute).pass, false)
})
test("trùng mã trong kỳ", () => assert.equal(state.safeParse(user(c(1), c(5))).success, false))
test("8.45 tổng thô đủ A, thi cuối cần 8.50", () => {
  const x = blank("a")
  x.parts[0].score = 9
  x.parts[1].score = 8
  assert.deepEqual(solve(x, ute, 8.5), [[8.5]])
  assert.equal(grade(fill(x, 8.49), ute).letter, "B")
})
test("nhiều ẩn và ràng buộc, mọi phương án đều đạt", () => {
  const x = blank("a")
  x.parts[0].floor = 9.3
  const rows = solve(x, ute, 7)
  assert.ok(rows.length > 1)
  for (const a of rows) {
    assert.ok(a[0] >= 9.3)
    assert.equal(grade(fill(x, a), ute).letter, "B")
  }
})
test("điểm liệt và mục tiêu bất khả thi", () => {
  const x = blank("a")
  x.parts[0].score = 1
  x.parts[0].floor = 2
  assert.deepEqual(solve(x, ute, 4), [])
  assert.equal(bounds(x, ute)[1].letter, "F")
  assert.deepEqual(solve(c(null), ute, 8.5, 8), [])
})
test("vét cạn đối chiếu điểm tối thiểu", () => {
  for (const decimal of [0, 1, 2])
    for (const goal of [4, 5.5, 7, 8.5, 9.3]) {
      const x = blank("a")
      x.parts[0].score = 6.2
      x.parts[1].score = 9
      x.parts[2].floor = 2.8
      const r = { ...ute, decimals: decimal }
      const got = solve(x, r, goal)[0]?.[0]
      let want
      for (let n = 0; n <= 1000; n++) {
        const g = grade(fill(x, n / 100), r)
        if (g.pass && g.ten! >= goal) {
          want = n / 100
          break
        }
      }
      assert.equal(got, want)
    }
})
test("mô phỏng bất biến", () => {
  const s = user(c(null))
  const before = JSON.stringify(s)
  assert.equal(simulate(s.courses, terms, ute, "max").gpa, 4)
  assert.equal(simulate(s.courses, terms, ute, "min").gpa, 0)
  assert.equal(before, JSON.stringify(s))
})
test("tối ưu nhiều môn và tính lại tất cả đề xuất", () => {
  const s = user(c(8), c(null, 2, "Y"), c(null, 3, "Z"))
  const result = plan(s, "a", "semester", "effort", 3.2)
  assert.ok(result.paths.length >= 2)
  for (const p of result.paths) {
    const g = summary([s.courses[0], ...p.choices.map((o) => fill(o.c, o.requirement))])
    assert.equal(p.gpa, g.gpa)
    assert.ok(g.gpa! >= 3.2)
  }
})
test("trần không đạt và học cải thiện", () => {
  const s = user(c(5), { ...c(null, 2, "Y"), cap: 7.6 })
  assert.equal(plan(s, "a", "semester", "safety", 3.6).possible, false)
  const x = retakes(s, 3.5, "credits")
  assert.equal(x.paths[0].choices[0].letter, "A")
  assert.equal(x.peak.gpa, 4)
})
test("trường hợp học lại đang học không nhân đôi mẫu", () => {
  const s = user(c(0), c(null, 3, "X", "b"), c(7, 3, "Y"))
  const x = plan(s, "b", "cumulative", "count", 3.5)
  assert.equal(x.peak.gpa, 3.5)
  assert.equal(x.add, 0)
})
test("tối thiểu một môn khi có nhiều lựa chọn", () => {
  const x = retakes(user(c(7), c(6, 2, "Y"), c(9, 1, "Z")), 3, "count")
  assert.equal(x.paths[0].cost, 1)
})
test("lộ trình, tiên quyết và học bổng", () => {
  const s = user(c(8), { ...c(null, 3, "Y"), pre: "Z" })
  s.program.total = 12
  s.program.elective = 2
  s.program.termsLeft = 1
  s.program.capacity = 6
  const g = graduation(s)
  assert.equal(g.left, 9)
  assert.equal(g.balance, 3)
  assert.equal(g.blocked.length, 1)
  assert.ok(scholarship(s, summary(s.courses)).some((x) => !x[0]))
})
test("phân giờ đúng ngân sách, Advisor dùng engine", () => {
  const s = user(c(8), c(null, 3, "Y"), c(null, 2, "Z"))
  assert.equal(
    priorities(s, 0).reduce((a, b) => a + b.hours, 0),
    18,
  )
  assert.match(advise(s, "a", "GPA hiện tại", 0), /3.00/)
})
test("import CSV, chặn trùng và sai", () => {
  const p = parseText("Mã môn,Tên môn,Tín chỉ,Điểm\nX,Tin,3,8\nX,A,3,9\nY,B,3,12", user(), "a")
  assert.equal(p.rows.length, 1)
  assert.equal(p.errors.length, 2)
})
test("khôi phục JSON và bảng Excel theo kỳ", () => {
  const s = initial(true)
  assert.deepEqual(preview(s, s, "a").restore, s)
  const v = preview(sheet(s, "courses"), { ...s, courses: [] }, s.terms[0].id)
  assert.equal(v.rows.length, s.courses.length)
  assert.deepEqual(v.rows.at(-1)?.parts, s.courses.at(-1)?.parts)
})

test("tốt nghiệp thay F bắt buộc không đếm trùng mẫu số", () => {
  const s = user(c(0, 3, "X"), c(8, 3, "Y"))
  s.program.total = 6
  s.program.elective = 0
  s.goals.graduation = 3.5
  const p = plan(s, "a", "graduation", "effort")
  assert.equal(p.repeat, 3)
  assert.equal(p.left, 0)
  assert.equal(p.peak.gpa, 3.5)
  assert.equal(p.required, 4)
  assert.equal(graduation(s).route.at(-1)?.projected, 3.5)
})
test("Hồ sơ nhiều lần học không đổi số TC tùy ý", () =>
  assert.equal(state.safeParse(user(c(9), c(8, 2, "X", "b"))).success, false))
test("Advisor phân biệt GPA kỳ với tích lũy", () => {
  const s = user(c(5), c(null, 3, "Y", "b"))
  assert.match(advise(s, "b", "Mục tiêu học kỳ 3.5", 0), /GPA kỳ tối đa 4.00/)
})
test("CSV tiếng Việt ưu tiên tổng kết, giữ số 0 và hai chữ số thập phân", () => {
  const a = parseText(
    '\ufeffMã môn,Tên môn,TC,Điểm,Điểm tổng kết\r\nX,"Tin, cơ bản",3,2,8,45\r\nY,Toán,1,9,0',
    user(),
    "a",
  )
  assert.deepEqual(a.errors, [])
  assert.equal(a.rows[0].name, "Tin, cơ bản")
  assert.equal(summary(a.rows).gpa, 3)
  assert.deepEqual(
    a.rows.map((c) => c.parts[0].score),
    [8.45, 0],
  )
})
test("CSV dấu chấm phẩy, tab, dấu sổ, có và không có hàng tiêu đề", () => {
  for (const sep of [";", "\t", "|"]) {
    const row = ["IT01", "Cơ sở dữ liệu", "3", "7,5"].join(sep)
    const header = ["Mã học phần", "Tên HP", "Số tín chỉ", "Điểm hệ 10"].join(sep)
    for (const data of [row, header + "\n" + row])
      assert.equal(parseText(data, user(), "a").rows[0]?.parts[0].score, 7.5)
  }
})
test("Không tự đoán cột, năm hay số TC khi nhập lại học phần", () => {
  const header = "Mã môn,Tên môn,TC,Điểm,Học kỳ,Năm\n"
  for (const data of [
    "Mã môn,Tên môn,TC,Điểm chữ\nX,Toán,3,A",
    'Mã môn,Tên môn,TC,Điểm\nX,"Toán,3,9',
    header + "X,Toán,4,8,2,2025",
    header + "X,Toán,3,8,2,",
    header + "X,Toán,3,8,2,2025-2029",
    header + "X,Toán,3,2,5,6,2,2025",
    "1 IT101 Lập trình C 3 8 7 9 8,5 A",
  ]) {
    const out = parseText(data, user(c(6)), "a")
    assert.equal(out.rows.length, 0, data)
    assert.ok(out.errors.length)
  }
  const out = parseText(header + "X,Toán,3,8,2,2025-2026", user(c(6)), "a")
  assert.equal(out.rows[0].term, "b")
})
test("OCR văn bản với STT, dấu phẩy và điểm chữ cuối dòng", () => {
  const out = parseText("1 IT101 Lập trình C 3 8,5 A\n2 MA1 Giải tích 1 2 7.0 B", user(), "a")
  assert.deepEqual(
    out.rows.map((r) => [r.code, r.name, r.credits, r.parts[0].score]),
    [
      ["IT101", "Lập trình C", 3, 8.5],
      ["MA1", "Giải tích 1", 2, 7],
    ],
  )
})
test("Tối ưu điểm cải thiện đã đậu trừ phần điểm cũ, giữ đúng mẫu số", () => {
  const s = user(c(5), c(7, 3, "Y"), c(null, 3, "X", "b"))
  const p = plan(s, "b", "cumulative", "effort", 3.5)
  assert.equal(p.repeat, 3)
  assert.equal(p.add, 0)
  assert.equal(p.required, 4)
  assert.equal(p.peak.gpa, 3.5)
  assert.equal(p.paths[0].choices[0].letter, "A")
})
test("Không đề xuất bỏ thi để giảm công sức, vẫn phát hiện trần dưới mức qua", () => {
  const s = user(c(10), c(null, 3, "Y"))
  const x = plan(s, "a", "semester", "effort", 1)
  assert.equal(x.paths[0].choices[0].letter, "D")
  s.courses[1].cap = 2
  const blocked = plan(s, "a", "semester", "effort", 3)
  assert.equal(blocked.possible, false)
  assert.equal(blocked.peak.gpa, 2)
})
test("Môn bắt buộc không thể qua không sinh thêm tín chỉ A ảo", () => {
  const s = user({ ...c(null), cap: 2 }, c(9, 3, "Y"))
  s.program.total = 6
  s.program.elective = 0
  const result = plan(s, "a", "graduation", "effort", 2.5)
  assert.equal(result.blocked, true)
  assert.equal(result.left, 0)
  assert.equal(result.peak.gpa, 2)
  assert.equal(result.possible, false)
})
