import { useState } from "react"
import { useApp } from "./store"
import { Modal, Field, Picker } from "./UI"
import { headers } from "@/lib/Sync"
import { grade } from "@/lib/GPAEngine"
import { fmt } from "@/lib/GradingRules"
import { output, preview, parseText, ocr, type Preview } from "@/lib/ImportExport"
export function Data() {
  const { s, modal, setModal, term, features, demo, notify, commit } = useApp(),
    [what, select] = useState("courses"),
    [p, set] = useState<Preview>(),
    [raw, write] = useState(""),
    [busy, wait] = useState(""),
    [error, warn] = useState("")
  async function process(file?: File) {
    wait("Đang đọc…")
    warn("")
    set(undefined)
    write("")
    try {
      if (!file) {
        const res = await fetch("/api/adapter", {
          method: "POST",
          headers,
          body: JSON.stringify({ kind: "qldt" }),
        })
        if (!res.ok) throw Error("Không đọc được QLĐT")
        set(preview(((await res.json()) as { courses: unknown[] }).courses, s, term))
        return
      }
      if (file.size > 16e6) throw Error("Tệp quá 16 MB")
      const kind = file.name.split(".").pop()?.toLowerCase()
      if (kind === "json") set(preview(JSON.parse(await file.text()), s, term))
      else if (kind === "xlsx")
        set(preview(await (await import("read-excel-file")).default(file), s, term))
      else {
        const txt = kind === "csv" ? await file.text() : await ocr(file, wait)
        write(txt)
        set(parseText(txt, s, term))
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
            XLSX, CSV, JSON, ảnh hoặc PDF. Cột theo thứ tự Mã môn, Tên môn, Tín chỉ, Điểm, Học kỳ, Năm.
            Thiếu kỳ và năm sẽ dùng kỳ đang chọn. OCR chạy tại thiết bị, hãy kiểm tra từng dòng.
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
          {raw && (
            <>
              <textarea
                aria-label="Dữ liệu nhận diện"
                rows={6}
                value={raw}
                onChange={(e) => {
                  write(e.target.value)
                  set(undefined)
                }}
              />
              <button onClick={() => set(parseText(raw, s, term))}>Kiểm tra lại sau khi sửa</button>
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
                      <th>TC</th>
                      <th>Điểm</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(p.restore?.courses ?? p.rows).map((c) => (
                      <tr key={c.id}>
                        <td>{c.code}</td>
                        <td>{c.name}</td>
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
