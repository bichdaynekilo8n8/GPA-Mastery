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
export function preview(data: unknown, s: State, term: string): Preview {
  const rows: Course[] = [],
    errors: string[] = []
  if (!Array.isArray(data)) {
    const restored = state.safeParse(data)
    if (restored.success) return { restore: restored.data, rows: [], errors: [] }
    throw Error("Bản sao lưu không hợp lệ.")
  }
  const seen = new Set(s.courses.map((c) => c.term + "|" + c.code))
  const header = Array.isArray(data[0]) ? data[0].map((x) => normal(String(x)).trim()) : []
  const has = header.some((x) => ["ma mon", "code", "ma hp", "ma hoc phan"].includes(x))
  const pick = (names: string[], fallback: number) =>
    has ? header.findIndex((x) => names.includes(x)) : fallback
  for (const [i, row] of data.slice(has ? 1 : 0).entries()) {
    let raw = row
    if (Array.isArray(row)) {
      const column = (names: string[], fallback = -1) => row[pick(names, fallback)]
      const code = String(column(["ma mon", "ma hp", "ma hoc phan", "code"], 0) ?? "").trim(),
        name = String(column(["ten mon", "ten hoc phan", "name", "ten hp"], 1) ?? "")
      const value = column(
        [
          "diem",
          "diem tong ket",
          "diem tong ket hp",
          "diem he 10",
          "diem so",
          "diem hoc phan",
          "score",
          "he 10",
        ],
        3,
      )
      const n = column(["hoc ky", "semester"], 4),
        year = column(["nam", "nam hoc", "year"], 5)
      const id =
        n && year ? s.terms.find((t) => t.n === +n && t.year === +String(year).slice(0, 4))?.id : term
      let parts = direct(
        value == null || String(value).trim() === "" ? null : Number(String(value).replace(",", ".")),
      )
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
        credits: Number(column(["tin chi", "so tin chi", "tc", "credits"], 2)),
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
      errors.push("Dòng " + (i + 1) + " · Sai mã, kỳ, tín chỉ hoặc điểm. Kiểm tra kỳ đã tạo.")
      continue
    }
    const key = c.data.term + "|" + c.data.code
    if (seen.has(key) || [...s.courses, ...rows].some((x) => x.id === c.data.id)) {
      errors.push("Trùng " + c.data.code + " · bỏ qua")
      continue
    }
    seen.add(key)
    rows.push(c.data)
  }
  return { rows, errors }
}
function hasTableHeader(line: string) {
  const value = normal(line)
  return (
    /\bma\s*(mon|hp|hoc phan)\b|\bcode\b/.test(value) &&
    /\b(tin chi|so tin chi|credits|\btc\b)/.test(value) &&
    /\b(diem|score|grade)\b/.test(value)
  )
}

function repairDecimalComma(rows: string[][]): string[][] {
  if (rows.length < 2) return rows
  const header = rows[0].map((cell) => normal(cell).trim())
  const scoreIndex = header.findIndex((cell) =>
    [
      "diem",
      "diem tong ket",
      "diem tong ket hp",
      "diem he 10",
      "diem so",
      "diem hoc phan",
      "score",
      "he 10",
    ].includes(cell),
  )
  if (scoreIndex < 0) return rows

  return [
    rows[0],
    ...rows.slice(1).map((row) => {
      if (row.length !== header.length + 1 || scoreIndex + 1 >= row.length) return row
      const whole = row[scoreIndex].trim()
      const fraction = row[scoreIndex + 1].trim()
      if (!/^\d{1,2}$/.test(whole) || !/^\d$/.test(fraction) || Number(whole + "." + fraction) > 10)
        return row
      const repaired = [...row]
      repaired.splice(scoreIndex, 2, whole + "." + fraction)
      return repaired
    }),
  ]
}

export function parseText(text: string, s: State, term: string) {
  const normalizedText = text.replace(/^\uFEFF/, "").replace(/\r/g, "")
  const lines = normalizedText.split("\n").filter((line) => line.trim())
  if (!lines.length) return { rows: [], errors: [] }

  if (hasTableHeader(lines[0]) && /[,;\t|]/.test(lines[0])) {
    const first = lines[0]
    const delimiter =
      first.includes("\t") || first.includes("|") ? "\t" : first.includes(";") ? ";" : ","
    const source = delimiter === "\t" ? normalizedText.replace(/\|/g, "\t") : normalizedText
    const parsed = Papa.parse<string[]>(source.trim(), { delimiter, skipEmptyLines: true })
    const rows = repairDecimalComma(parsed.data)
    const result = preview(rows, s, term)
    if (parsed.errors.length) {
      result.errors.unshift(
        ...parsed.errors
          .slice(0, 10)
          .map((error) => "Dòng CSV " + (error.row + 1) + " · " + error.message),
      )
    }
    return result
  }

  const pattern =
    /^(?:\d{1,3}\s+)?([A-Z0-9][A-Z0-9._-]{0,35})[\s,;|\t]+(.+?)[\s,;|\t]+(\d{1,3})[\s,;|\t]+(\d+(?:[.,]\d+)?)(?:[\s,;|\t]+([A-F](?:\+)?|[PXIR]))?$/i
  const raw = lines.map((line) => {
    const match = line.trim().match(pattern)
    return match ? match.slice(1, 5) : [line.trim()]
  })
  return preview(raw, s, term)
}
export async function ocr(file: File, progress: (s: string) => void) {
  let engine: import("tesseract.js").Worker | undefined
  async function scan(input: File | HTMLCanvasElement) {
    const { createWorker } = await import("tesseract.js")
    const base = location.origin + "/reader/"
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
    pdf.GlobalWorkerOptions.workerSrc = "/reader/pdf.worker.min.mjs"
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
