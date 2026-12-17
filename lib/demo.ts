import { blank, direct, type State, uid } from "./model"
import { ute } from "./GradingRules"
export function initial(demo = false): State {
  const now = new Date(),
    year = now.getFullYear() - (now.getMonth() < 7 ? 1 : 0),
    n = now.getMonth() < 7 ? 2 : 1
  const terms = Array.from({ length: demo ? 6 : 1 }, (_, i) => {
    const k = n - 1 + i - (demo ? 5 : 0)
    return { id: uid(), year: year + Math.floor(k / 2), n: 1 + ((k + 20) % 2) }
  })
  const s: State = {
    version: 1,
    name: demo ? "Minh Anh" : "Sinh viên",
    rules: structuredClone(ute),
    terms,
    courses: [],
    goals: { semester: 3.6, cumulative: 3.6, graduation: 3.6, hours: 18 },
    program: {
      name: "Công nghệ thông tin",
      total: 150,
      elective: 15,
      capacity: 18,
      termsLeft: 4,
      prereqs: "",
      conduct: demo ? 88 : null,
      outputs: false,
      discipline: false,
      retaken: 0,
    },
    scholarship: {
      name: "Mục tiêu học bổng cá nhân",
      credits: 15,
      gpa: 3.6,
      conduct: 80,
      noFail: true,
      other: "",
      confirmed: false,
    },
    events: [],
    scenarios: [],
  }
  if (!demo) return s
  const names = [
    ["Lập trình cơ bản", "Giải tích I", "Đại số tuyến tính", "Vật lý", "Anh văn 1", "Kỹ năng giao tiếp"],
    [
      "Kỹ thuật lập trình",
      "Giải tích II",
      "Tin học cơ bản",
      "Toán rời rạc",
      "Pháp luật đại cương",
      "Anh văn 2",
    ],
    [
      "Kiến trúc máy tính",
      "Cơ sở dữ liệu",
      "Hệ điều hành",
      "Xác suất thống kê",
      "Anh văn 3",
      "Triết học",
    ],
    [
      "Cấu trúc dữ liệu",
      "Nguyên lý lập trình",
      "Đồ họa máy tính",
      "Phân tích hệ thống",
      "Kinh tế chính trị",
      "Lý thuyết đồ thị",
    ],
    [
      "Lập trình Java",
      "Hệ quản trị CSDL",
      "An toàn thông tin",
      "Công nghệ phần mềm",
      "Kỹ năng nghề nghiệp",
      "Thực tập cơ sở",
    ],
    [
      "Lập trình Web",
      "Trí tuệ nhân tạo",
      "Mạng máy tính",
      "Phân tích thuật toán",
      "Lập trình di động",
      "Kiểm thử phần mềm",
    ],
  ]
  const scores = [
    [9, 8, 6, 8.2, 5, 9],
    [9.2, 8.7, 8.8, 7.6, 6.4, 8],
    [8.5, 8.6, 7.2, 6.3, 8, 7.7],
    [9, 8.5, 7.6, 8.8, 8, 9.1],
    [8.9, 8.4, 8.8, 7.2, 6.9, 9],
    [null, null, 8.6, 8.2, 9.2, null],
  ]
  names.forEach((row, i) =>
    row.forEach((name, j) => {
      const c = blank(terms[i].id),
        x = scores[i][j]
      s.courses.push({
        ...c,
        name,
        code:
          i === 5
            ? ["IT305", "IT312", "IT307", "IT318", "IT321", "IT326"][j]
            : "CS" + (100 + i * 10 + j),
        credits: [3, 3, 3, 3, 2, 2][j],
        difficulty: [3, 5, 4, 4, 3, 2][j],
        elective: j === 5,
        group: j === 4 || i < 2 ? "Đại cương" : i < 4 ? "Cơ sở ngành" : "Chuyên ngành",
        parts:
          x !== null
            ? direct(x)
            : c.parts.map((p, k) => ({
                ...p,
                score: [j === 1 ? 8 : 9, j === 5 ? null : j === 0 ? 8 : 6.5, null][k],
              })),
      })
    }),
  )
  s.events = ["Thi cuối kỳ", "Nộp đồ án", "Thảo luận nhóm", "Ôn tập chương 4", "Thi thực hành"].map(
    (title, i) => {
      const d = new Date(now)
      d.setDate(d.getDate() + [2, 4, 6, 8, 12][i])
      d.setHours([8, 23, 14, 16, 8][i], [0, 59, 0, 0, 30][i])
      const c = s.courses.at(-[5, 6, 1, 5, 6][i])!
      return {
        id: uid(),
        title: c.name,
        code: c.code,
        note: title + (i === 0 ? " · Phòng A203" : ""),
        type: (["Thi", "Deadline", "Lịch học", "Ôn tập", "Thi"] as const)[i],
        done: false,
        when: new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16),
      }
    },
  )
  return s
}
