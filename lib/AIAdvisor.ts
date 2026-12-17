import { retakes } from "./RetakePlanner"
import { normal, type State } from "./model"
import { solve } from "./GradeCalculator"
import { pending, scope, summarize } from "./GPAEngine"
import { fmt, rank } from "./GradingRules"
import { graduation, scholarship } from "./GraduationPlanner"
import { plan } from "./Optimizer"
import { priorities, upcoming } from "./StudyPlanner"
export function advise(s: State, term: string, q: string, now: number) {
  const a = normal(q),
    r = s.rules,
    semester = summarize(scope(s.courses, s.terms, term, true), s.terms, r)
  const base = summarize(scope(s.courses, s.terms, term), s.terms, r),
    p = graduation(s)
  const goal = /hoc ky|ky nay/.test(a) ? "semester" : /tot nghiep/.test(a) ? "graduation" : "cumulative"
  const target = Number(a.match(/\b[0-4][.,]\d{1,3}\b/)?.[0].replace(",", ".")) || s.goals[goal]
  const c = s.courses
    .filter(pending)
    .find((c) => a.split(/[\s,;?!]+/).includes(normal(c.code)) || a.includes(normal(c.name)))
  if (c) {
    const band = /qua mon|qua hoc phan/.test(a)
      ? { letter: "qua môn", min: r.pass }
      : (r.bands.find(
          (b) =>
            a
              .toUpperCase()
              .split(/[\s,;?!]+/)
              .includes(b.letter) && b.letter !== "F",
        ) ?? r.bands[0])
    const scores = solve(c, r, band.min, c.cap)[0]
    return (
      c.name +
      " · " +
      band.letter +
      "\n" +
      (scores
        ? c.parts
            .filter((p) => p.score === null)
            .map((v, i) => v.name + " ≥ " + fmt(scores[i]))
            .join(", ") + " nếu cùng đạt các mốc này."
        : "Không thể đạt trong giới hạn điểm đã đặt.")
    )
  }
  if (/hoc bong/.test(a)) {
    const lacking = scholarship(s, semester).filter((x) => !x[0])
    return (
      "Theo tiêu chí tự đặt, " +
      (lacking.length
        ? "chưa đạt hoặc thiếu dữ liệu về " + lacking.map((x) => x[1]).join(", ")
        : "đã đủ các mốc đang theo dõi.") +
      " Chưa có kết quả xét của trường."
    )
  }
  if (/cai thien|hoc lai/.test(a)) {
    const x = retakes(s, target, "count")
    return (
      (x.possible ? "Để đạt " + target : "Mục tiêu ngoài tầm. CPA tối đa " + fmt(x.peak.gpa)) +
      " · " +
      (x.paths[0].choices
        .filter((y) => y.count)
        .map((y) => y.c.name + " lên " + y.letter)
        .join(", ") || "Không có môn cần nâng hoặc đủ điều kiện nâng.")
    )
  }
  if (/tot nghiep/.test(a) && !/muc tieu|de dat|can dat|toi uu|gpa/.test(a))
    return (
      "Còn " +
      p.left +
      " tín chỉ, gồm " +
      p.requiredLeft +
      " bắt buộc và " +
      p.electiveLeft +
      " tự chọn. " +
      (p.balance ? "Cần thêm thời gian học. " : "") +
      "Dự tính theo lộ trình mục tiêu · " +
      p.level +
      ". Cần đối chiếu chuẩn đầu ra."
    )
  if (/lich|deadline|khi nao/.test(a))
    return (
      upcoming(s)
        .slice(0, 5)
        .map((v) => v.type + " · " + v.title + " · " + v.when.replace("T", " "))
        .join("\n") || "Chưa có lịch."
    )
  if (/on tap|uu tien|phan bo|diem can|bao nhieu diem/.test(a))
    return (
      priorities(s, now)
        .map(
          (x) =>
            x.c.name +
            " · " +
            x.hours +
            " giờ/tuần · " +
            (x.need === null
              ? "không đạt mục tiêu " + x.target.letter + " với trần đã đặt"
              : "cần " + x.need + " mỗi đầu điểm còn lại để đạt " + x.target.letter),
        )
        .join("\n") || "Chưa có học phần chờ điểm."
    )
  if (/quy che|thang diem/.test(a))
    return (
      r.school +
      " · " +
      r.source +
      "\n" +
      r.bands.map((b) => b.letter + " từ " + b.min + " (" + b.points + "/4)").join(", ") +
      ". Làm tròn tổng kết " +
      r.decimals +
      " chữ số."
    )
  if (/muc tieu|de dat|can dat|toi uu|gpa tot nghiep/.test(a)) {
    const x = plan(s, term, goal, "effort", target)
    if (x.peak.gpa === null) return "Chưa có dữ liệu để tính."
    return (
      "Dự tính " +
      (goal === "semester" ? "GPA kỳ" : "CPA") +
      " tối đa " +
      fmt(x.peak.gpa) +
      ". " +
      (x.required !== null
        ? "Trung bình cần trên phần còn lại trước làm tròn là " + fmt(x.required, 3) + ". "
        : "") +
      (x.left ? "Kịch bản giả định " + x.left + " TC chưa nhập đạt mức cao nhất. " : "") +
      (x.possible
        ? x.paths[0].choices.map((o) => o.c.code + " " + o.letter).join(", ") ||
          (x.left ? "Cần bổ sung danh sách môn dự kiến." : "Đã đạt mục tiêu.")
        : "Chưa thể đạt " + target + " với dữ liệu hiện có.")
    )
  }
  if (/gpa|cpa|diem|hoc luc/.test(a))
    return (
      "Đã có điểm · CPA " +
      fmt(base.gpa) +
      " (" +
      rank(base.gpa, r) +
      "), GPA kỳ " +
      fmt(semester.gpa) +
      ". Đã đạt " +
      base.passed +
      " tín chỉ. Các môn chờ điểm được loại khỏi phép tính."
    )
  return "Mình có thể tra GPA, quy chế, học bổng, lịch thi hoặc mục tiêu. Để tính điểm còn thiếu, hãy nhập mã môn đang học kèm hạng mong muốn."
}
