import { baseURL } from "./platform"
import Papa from "papaparse"
import {
  blank,
  course,
  direct,
  normal,
  ordered,
  state,
  termName,
  type Course,
  type State,
} from "./model"
import { grade, scope, summarize } from "./GPAEngine"
import { priorities } from "./StudyPlanner"
import { rank } from "./GradingRules"
export const sheet = (s: State, what: string) => {
  if (what === "study")
    return [
      ["Loại", "Tên", "Mã môn", "Thời gian", "Ghi chú", "Hoàn thành", "Giờ / tuần"],
      ...s.events.map((e) => [e.type, e.title, e.code, e.when, e.note, e.done ? "Có" : "Chưa", ""]),
      ...priorities(s, Date.now()).map((x) => [
        "Gợi ý ôn",
        x.c.name,
        x.c.code,
        "",
        "Độ khó " + x.c.difficulty,
        "",
        x.hours,
      ]),
    ]
  if (what === "gpa")
    return [
      ["Học kỳ", "GPA", "CPA", "Hệ 10 tích lũy", "TC đạt", "TC trượt", "Học lực"],
      ...ordered(s.terms).map((t) => {
        const a = summarize(scope(s.courses, s.terms, t.id), s.terms, s.rules),
          b = summarize(scope(s.courses, s.terms, t.id, true), s.terms, s.rules)
        return [
          termName(t),
          b.gpa ?? "",
          a.gpa ?? "",
          a.ten ?? "",
          a.passed,
          a.failed,
          rank(a.gpa, s.rules),
        ]
      }),
    ]
  return [
    [
      "Mã môn",
      "Tên môn",
      "Tín chỉ",
      "Điểm",
      "Học kỳ",
      "Năm",
      "Chữ",
      "Hệ 4",
      "Chế độ",
      "Nhóm",
      "Tự chọn",
      "Thành phần",
    ],
    ...s.courses.map((c) => {
      const g = grade(c, s.rules),
        t = s.terms.find((v) => v.id === c.term)!
      return [
        c.code,
        c.name,
        c.credits,
        g.ten ?? "",
        t.n,
        t.year,
        g.letter,
        g.points ?? "",
        c.mode,
        c.group,
        +c.elective,
        JSON.stringify(c.parts),
      ]
    }),
  ]
}
function download(blob: Blob, file: string) {
  const url = URL.createObjectURL(blob),
    el = document.createElement("a")
  el.href = url
  el.download = file
  el.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
export async function output(s: State, what: string, kind: string) {
  const rows = sheet(s, what),
    name = "GPA-Mastery-" + what
  if (kind === "json") {
    const data = what === "backup" ? s : what === "courses" ? s.courses : rows
    download(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }), name + ".json")
  }
  if (kind === "csv")
    download(
      new Blob(["\ufeff" + Papa.unparse(rows, { escapeFormulae: true })], {
        type: "text/csv;charset=utf-8",
      }),
      name + ".csv",
    )
  if (kind === "xlsx") {
    const write = (await import("write-excel-file")).default
    await write(
      rows.map((row, i) =>
        row.map((value) =>
          typeof value === "number"
            ? { type: Number, value }
            : {
                type: String,
                value: String(value),
                ...(i === 0 ? { fontWeight: "bold" as const } : {}),
              },
        ),
      ),
      { fileName: name + ".xlsx", columns: rows[0].map((_, i) => ({ width: i === 1 ? 38 : 22 })) },
    )
  }
  if (kind === "pdf") {
    const win = window.open("", "_blank")
    if (!win) throw Error("Hãy cho phép cửa sổ in")
    win.opener = null
    const doc = win.document
    doc.title = name
    doc.documentElement.lang = "vi"
    const style = doc.createElement("style")
    style.textContent =
      "@page{size:A4 landscape;margin:12mm}body{font:13px Arial;color:#18223b}table{width:100%;border-collapse:collapse}td,th{padding:7px;border:1px solid #dae1ed;text-align:left}th{background:#eeeaff}tr{break-inside:avoid}"
    doc.head.appendChild(style)
    const title = doc.createElement("h2")
    title.textContent =
      "GPA Mastery · " +
      s.name +
      " · " +
      ({ gpa: "Báo cáo GPA", study: "Kế hoạch học tập", courses: "Bảng điểm" }[what] ?? "")
    doc.body.appendChild(title)
    const table = doc.createElement("table")
    rows.forEach((row, i) => {
      const tr = table.insertRow()
      for (const v of row.slice(0, 11)) {
        const cell = doc.createElement(i ? "td" : "th")
        cell.textContent = String(v)
        tr.appendChild(cell)
      }
    })
    doc.body.appendChild(table)
    win.print()
  }
}
export type Preview = { rows: Course[]; errors: string[]; restore?: State; raw?: string }
const codes = ["ma mon", "ma hp", "ma hoc phan", "ma mon hoc", "code"]
const names = ["ten mon", "ten mon hoc", "ten hoc phan", "name", "ten hp"]
const units = ["tin chi", "so tin chi", "tc", "stc", "credits"]
const scores = [
  "diem tong ket hp",
  "diem tong ket",
  "diem hoc phan",
  "diem he 10",
  "he 10",
  "diem so",
  "score",
  "diem",
]
const normalizeHeader = (x: unknown) => normal(String(x)).trim().replace(/\s+/g, " ")
function indexOfColumn(header: string[], aliases: string[]) {
  for (const alias of aliases) {
    const index = header.indexOf(alias)
    if (index !== -1) return index
  }
  return -1
}
const empty = (value: unknown) => value == null || !String(value).trim()
const numberCell = (value: unknown) => {
  const v = String(value).trim()
  return /^\d+(?:[.,]\d+)?$/.test(v) ? Number(v.replace(",", ".")) : NaN
}

export function preview(data: unknown, s: State, term: string): Preview {
  const rows: Course[] = [],
    errors: string[] = []
  if (!Array.isArray(data)) {
    const restored = state.safeParse(data)
    if (restored.success) return { restore: restored.data, rows: [], errors: [] }
    throw Error("Bản sao lưu không hợp lệ.")
  }
  const seen = new Set(s.courses.map((c) => c.term + "|" + c.code))
  const ids = new Set(s.courses.map((c) => c.id))
  const creditsByCode = new Map(s.courses.map((c) => [c.code, c.credits]))
  const header = Array.isArray(data[0]) ? data[0].map(normalizeHeader) : []
  const has = indexOfColumn(header, codes) >= 0
  const pick = (aliases: string[], fallback: number) => (has ? indexOfColumn(header, aliases) : fallback)
  if (
    has &&
    (pick(names, -1) < 0 ||
      pick(units, -1) < 0 ||
      (pick(scores, -1) < 0 && !header.includes("thanh phan")))
  )
    return { rows, errors: ["Cần cột tên môn, tín chỉ và điểm hệ 10 hoặc thành phần."] }
  const offset = has ? 1 : 0
  for (const [i, row] of data.slice(offset).entries()) {
    const line = "Dòng " + (i + offset + 1) + " · "
    if (rows.length + s.courses.length >= 600) {
      errors.push("Hồ sơ chỉ chứa tối đa 600 lượt học. Đã dừng tại dòng " + (i + offset + 1))
      break
    }
    let raw = row
    if (Array.isArray(row)) {
      if ((has && row.length !== header.length) || (!has && (row.length < 4 || row.length > 6))) {
        errors.push(line + "Số cột không khớp. Kiểm tra dấu phân cách.")
        continue
      }
      const column = (aliases: string[], fallback = -1) => row[pick(aliases, fallback)]
      const code = String(column(codes, 0) ?? "").trim(),
        name = String(column(names, 1) ?? "")
      const value = column(scores, 3)
      const n = column(["hoc ky", "semester"], 4),
        year = column(["nam", "nam hoc", "year"], 5)
      const y = String(year)
        .trim()
        .match(/^(\d{4})(?:\s*[-–/]\s*(\d{4}))?$/)
      const id =
        empty(n) && empty(year)
          ? term
          : y && (!y[2] || +y[2] === +y[1] + 1)
            ? s.terms.find((t) => t.n === numberCell(n) && t.year === +y[1])?.id
            : undefined
      if (!id) {
        errors.push(line + "Kiểm tra học kỳ và năm học đã tạo.")
        continue
      }
      let parts = direct(empty(value) ? null : numberCell(value))
      const serialized = column(["thanh phan"])
      if (serialized)
        try {
          parts = JSON.parse(serialized)
        } catch {
          errors.push("Sai đầu điểm " + code)
          continue
        }
      raw = {
        ...blank(id ?? ""),
        code,
        name,
        credits: numberCell(column(units, 2)),
        mode: column(["che do"]) || "regular",
        group: column(["nhom"]) || "Nhập tệp",
        elective: !!Number(column(["tu chon"])),
        parts,
      }
    } else if (row && typeof row === "object") {
      raw = {
        ...blank(term),
        ...row,
        term: s.terms.some((t) => t.id === row.term) ? row.term : term,
        parts: row.parts ?? direct(row.score ?? null),
      }
    }
    const c = course.safeParse(raw)
    if (!c.success) {
      errors.push(line + "Sai mã, tên, kỳ, tín chỉ, trọng số hoặc điểm.")
      continue
    }
    const key = c.data.term + "|" + c.data.code
    if (seen.has(key) || ids.has(c.data.id)) {
      errors.push("Trùng " + c.data.code + " · bỏ qua")
      continue
    }
    if (creditsByCode.has(c.data.code) && creditsByCode.get(c.data.code) !== c.data.credits) {
      errors.push(line + "Số tín chỉ của " + c.data.code + " không khớp lần học khác.")
      continue
    }
    ids.add(c.data.id)
    creditsByCode.set(c.data.code, c.data.credits)
    seen.add(key)
    rows.push(c.data)
  }
  return { rows, errors }
}
function repairDecimalComma(rows: string[][]) {
  if (rows.length < 2) return rows
  const header = rows[0].map(normalizeHeader)
  const scoreIndex = indexOfColumn(header, scores)
  if (scoreIndex < 0 || indexOfColumn(header, codes) < 0) return rows
  return rows.map((row) => {
    if (row.length !== header.length + 1) return row
    const whole = row[scoreIndex].trim(),
      fraction = row[scoreIndex + 1].trim()
    if (!/^\d{1,2}$/.test(whole) || !/^\d{1,2}$/.test(fraction) || Number(whole + "." + fraction) > 10)
      return row
    const repaired = [...row]
    repaired.splice(scoreIndex, 2, whole + "." + fraction)
    return repaired
  })
}
export function parseText(text: string, s: State, term: string): Preview {
  const source = text
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .trim()
  if (!source) return { rows: [], errors: ["Chưa có dòng dữ liệu."] }
  const lines = source.split("\n").filter((line) => line.trim())
  const first = lines[0]
  const delimiter = ["\t", ";", "|", ","].find((d) => first.split(d).length >= 4)
  if (delimiter) {
    const parsed = Papa.parse<string[]>(source, { delimiter, skipEmptyLines: "greedy" })
    if (parsed.errors.length)
      return {
        rows: [],
        errors: parsed.errors
          .slice(0, 10)
          .map((e) => "Dòng CSV " + ((e.row ?? 0) + 1) + " · " + e.message),
      }
    return preview(delimiter === "," ? repairDecimalComma(parsed.data) : parsed.data, s, term)
  }
  // Whitespace-only OCR has no column boundaries. Reject ambiguous numeric tails.
  const pattern =
    /^(?:\d{1,3}\s+)?([A-Z0-9][A-Z0-9._-]{0,35})\s+(.+?)\s+(\d{1,3})\s+(\d+(?:[.,]\d+)?)(?:\s+(?:[A-F]\+?|[PXIR]))?$/i
  const raw = lines.map((line) => {
    const match = line.trim().match(pattern)
    if (!match || /(?:^|\s)\d+(?:[.,]\d+)?\s+\d+(?:[.,]\d+)?$/.test(match[2])) return [line.trim()]
    return match.slice(1, 5)
  })
  return preview(raw, s, term)
}
export async function ocr(file: File, progress: (s: string) => void) {
  let engine: import("tesseract.js").Worker | undefined
  async function scan(input: File | HTMLCanvasElement) {
    const { createWorker } = await import("tesseract.js")
    const base = location.origin + baseURL + "reader/"
    engine ??= await createWorker("vie", 1, {
      workerPath: base + "worker.min.js",
      corePath: base + "tesseract-core-lstm.wasm.js",
      langPath: base,
      logger: (m) => progress("OCR · " + Math.round(m.progress * 100) + "%"),
    })
    return (await engine.recognize(input)).data.text
  }
  try {
    if (!file.name.toLowerCase().endsWith(".pdf")) return await scan(file)
    const pdf = await import("pdfjs-dist")
    pdf.GlobalWorkerOptions.workerSrc = baseURL + "reader/pdf.worker.min.mjs"
    const doc = await pdf.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
    if (doc.numPages > 30) throw Error("Vui lòng chia tệp thành tối đa 30 trang.")
    const lines = []
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i)
      const content = await page.getTextContent()
      let text = "",
        y = Infinity
      for (const item of content.items)
        if ("str" in item) {
          if (Math.abs(item.transform[5] - y) > 4) text += "\n"
          text += item.str + " "
          y = item.transform[5]
        }
      if (text.trim().length < 10) {
        const canvas = document.createElement("canvas"),
          viewport = page.getViewport({ scale: 2 })
        if (viewport.width * viewport.height > 2e7) throw Error("Trang quá lớn")
        canvas.width = viewport.width
        canvas.height = viewport.height
        await page.render({ canvas, viewport }).promise
        text = await scan(canvas)
      }
      lines.push(text.trim())
      page.cleanup()
    }
    await doc.destroy()
    return lines.join("\n")
  } finally {
    await (engine as import("tesseract.js").Worker | undefined)?.terminate()
  }
}
