import { useEffect, useState } from "react"
import { useApp } from "./store"
import { Modal, Field, Picker } from "./UI"
import { headers } from "@/lib/Sync"
import { termName } from "@/lib/model"
import { grade } from "@/lib/GPAEngine"
import { fmt } from "@/lib/GradingRules"
import { output, preview, parseText, ocr, type Preview } from "@/lib/ImportExport"
export function Data() {
  const { s, modal, setModal, term, features, demo, notify, commit } = useApp(),
    [what, select] = useState("courses"),
    [p, set] = useState<Preview>(),
    [raw, write] = useState<string>(),
    [busy, wait] = useState(""),
    [error, warn] = useState(""),
    [source, keepSource] = useState<{ kind: "text" | "rows"; value: unknown }>()

  useEffect(() => {
    if (!source) return
    set(
      source.kind === "text" ? parseText(String(source.value), s, term) : preview(source.value, s, term),
    )
  }, [term, source, s])
  async function process(file?: File) {
    wait("Đang đọc…")
    warn("")
    set(undefined)
    keepSource(undefined)
    write(undefined)
    try {
      if (!file) {
        const res = await fetch("/api/adapter", {
          method: "POST",
          headers,
          body: JSON.stringify({ kind: "qldt" }),
        })
        if (!res.ok) throw Error("Không đọc được QLĐT")
        const data = ((await res.json()) as { courses: unknown[] }).courses
        set(preview(data, s, term))
        keepSource({ kind: "rows", value: data })
        return
      }
      if (file.size > 16e6) throw Error("Tệp quá 16 MB")
      const kind = file.name.split(".").pop()?.toLowerCase()
      if (kind === "json") {
        const data = JSON.parse(await file.text())
        set(preview(data, s, term))
        if (Array.isArray(data)) keepSource({ kind: "rows", value: data })
      } else if (kind === "xlsx") {
        const data = await (await import("read-excel-file")).default(file)
        set(preview(data, s, term))
        keepSource({ kind: "rows", value: data })
      } else {
        const txt = kind === "csv" ? await file.text() : await ocr(file, wait)
        write(txt)
        set(parseText(txt, s, term))
        keepSource({ kind: "text", value: txt })
      }
    } catch (e) {
      warn(e instanceof Error ? e.message : "Không thể đọc tệp")
    } finally {
      wait("")
    }
  }
  return (
    <Modal
      wide
      title={modal === "import" ? "Nhập và kiểm tra dữ liệu" : "Xuất dữ liệu"}
      close={() => setModal("")}
    >
      {modal === "export" ? (
        <div className="stack">
          <Field label="Nội dung">
            <select onChange={(e) => select(e.target.value)} value={what}>
              <option value="courses">Bảng điểm</option>
              <option value="gpa">Báo cáo GPA</option>
              <option value="study">Kế hoạch học tập</option>
              <option value="backup">Bản sao lưu toàn bộ hồ sơ</option>
            </select>
          </Field>
          <div className="actions">
            {(what === "backup" ? ["json"] : ["pdf", "xlsx", "csv", "json"]).map((k) => (
              <button key={k} onClick={() => output(s, what, k).catch((e) => notify(e.message))}>
                {k.toUpperCase()}
              </button>
            ))}
          </div>
          <small>
            PDF dùng hộp thoại in. Chọn JSON toàn bộ hồ sơ để khôi phục đầy đủ các kỳ và kịch bản.
          </small>
        </div>
      ) : (
        <div className="stack">
          <Picker />
          <small>
            XLSX, CSV, JSON, ảnh hoặc PDF. Có thể dùng các cột mã môn, tên học phần, tín chỉ, điểm số,
            học kỳ và năm. OCR chạy tại thiết bị. Kiểm tra kỳ và từng dòng trước khi nhập.
          </small>
          <input
            aria-label="Chọn tệp"
            type="file"
            accept=".xlsx,.csv,.json,image/*,.pdf"
            disabled={!!busy}
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) void process(file)
              e.currentTarget.value = ""
            }}
          />
          {features.qldt && !demo && (
            <button disabled={!!busy} onClick={() => process()}>
              Đọc từ QLĐT đã liên kết
            </button>
          )}
          {busy && <p role="status">{busy}</p>}
          {error && <b className="bad">{error}</b>}
          {raw !== undefined && (
            <>
              <textarea
                aria-label="Dữ liệu nhận diện"
                rows={6}
                value={raw}
                onChange={(e) => {
                  write(e.target.value)
                  keepSource(undefined)
                  set(undefined)
                }}
              />
              <button
                onClick={() => {
                  set(parseText(raw, s, term))
                  keepSource({ kind: "text", value: raw })
                }}
              >
                Kiểm tra lại sau khi sửa
              </button>
            </>
          )}
          {p && (
            <>
              <h3>
                {p.restore
                  ? "Thay toàn bộ hồ sơ bằng " +
                    p.restore.name +
                    " · " +
                    p.restore.courses.length +
                    " môn · " +
                    p.restore.terms.length +
                    " học kỳ"
                  : p.rows.length + " hợp lệ · " + p.errors.length + " dòng bị loại"}
              </h3>
              {p.errors.length > 0 && (
                <div className="notice warn">{p.errors.slice(0, 20).join("\n")}</div>
              )}
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Mã</th>
                      <th>Tên</th>
                      <th>Học kỳ</th>
                      <th>TC</th>
                      <th>Điểm</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(p.restore?.courses ?? p.rows).map((c) => (
                      <tr key={c.id}>
                        <td>{c.code}</td>
                        <td>{c.name}</td>
                        <td>{termName((p.restore ?? s).terms.find((t) => t.id === c.term)!)}</td>
                        <td>{c.credits}</td>
                        <td>{fmt(grade(c, p.restore?.rules ?? s.rules).ten)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button
                className="primary"
                disabled={!p.restore && !p.rows.length}
                onClick={() => {
                  if (p.restore && !confirm("Ghi đè hồ sơ hiện tại bằng bản sao đã chọn?")) return
                  if (
                    commit(p.restore ?? { ...s, courses: [...s.courses, ...p.rows] }, "Đã nhập dữ liệu")
                  )
                    setModal("")
                }}
              >
                {p.restore ? "Xác nhận khôi phục" : "Nhập các dòng hợp lệ"}
              </button>
            </>
          )}
        </div>
      )}
    </Modal>
  )
}
