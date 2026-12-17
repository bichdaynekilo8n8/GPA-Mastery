import { useState } from "react"
import { Plus, Trash2, Upload, Download, History, Undo2, Redo2, Pencil, Calculator } from "lucide-react"
import { blank, course, direct, modes, normal, ordered, termName, uid, type Course } from "@/lib/model"
import { grade, scope, summarize } from "@/lib/GPAEngine"
import { bounds, solve, unknown } from "@/lib/GradeCalculator"
import { fmt } from "@/lib/GradingRules"
import { Badge, Empty, Field, Modal, Num, Picker, Subject } from "./UI"
import { useApp } from "./store"
export function Parts({ c, on }: { c: Course; on: (c: Course) => void }) {
  const { s } = useApp(),
    sum = c.parts.reduce((a, p) => a + p.weight, 0)
  const update = (i: number, change: Partial<Course["parts"][number]>) =>
    on({ ...c, parts: c.parts.map((v, k) => (i === k ? { ...v, ...change } : v)) })
  return (
    <div className="stack compact">
      <div className="head">
        <h3>Điểm thành phần</h3>
        <button
          type="button"
          className="link"
          onClick={() => on({ ...c, parts: c.parts.length > 1 ? direct(null) : blank(c.term).parts })}
        >
          {c.parts.length > 1 ? "Nhập tổng kết" : "Chia đầu điểm"}
        </button>
      </div>
      {c.parts.map((p, i) => (
        <div key={i} className="parts">
          <Field label="Đầu điểm">
            <input required value={p.name} onChange={(e) => update(i, { name: e.target.value })} />
          </Field>
          <Num
            label="Trọng số %"
            min={0.01}
            max={100}
            value={p.weight}
            on={(weight) => update(i, { weight })}
          />
          <Num label="Điểm" value={p.score} optional on={(score) => update(i, { score })} />
          <Num label="Sàn" value={p.floor} on={(floor) => update(i, { floor })} />
          <button
            type="button"
            className="icon"
            aria-label="Xóa đầu điểm"
            disabled={c.parts.length === 1}
            onClick={() => on({ ...c, parts: c.parts.filter((_, k) => i !== k) })}
          >
            <Trash2 />
          </button>
        </div>
      ))}
      <div className="head">
        <button
          type="button"
          className="link"
          onClick={() =>
            on({
              ...c,
              parts: [
                ...c.parts,
                {
                  name: "Bài " + (c.parts.length + 1),
                  score: null,
                  weight: Math.max(0, 100 - sum),
                  floor: 0,
                },
              ],
            })
          }
        >
          <Plus />
          Thêm đầu điểm
        </button>
        <strong className={Math.abs(sum - 100) < 1e-7 ? "good" : "bad"}>
          Tổng {+sum.toFixed(4)}% / 100%
        </strong>
      </div>
      <small>
        Để trống điểm chưa có. Dưới sàn sẽ trượt môn.
        {s.rules.replace === "ute" && c.parts.length > 1 && c.parts.length < (c.credits < 2 ? 2 : 3)
          ? " QĐ 475 yêu cầu thêm đầu điểm."
          : ""}
      </small>
    </div>
  )
}
export function EditCourse({
  original,
  close,
  save,
  remove,
  scenario = false,
}: {
  original: Course
  close: () => void
  save: (v: Course) => void
  remove?: () => void
  scenario?: boolean
}) {
  const { s } = useApp(),
    [c, set] = useState(original),
    [error, err] = useState("")
  const patch = (d: Partial<Course>) => set({ ...c, ...d })
  const valid = course.safeParse(c)
  const g = valid.success ? grade(c, s.rules) : null
  return (
    <Modal
      title={scenario ? "Môn giả định" : remove ? "Chỉnh sửa học phần" : "Thêm học phần"}
      close={close}
      wide
    >
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          if (!valid.success) return err(valid.error.issues[0].message)
          save(valid.data)
        }}
      >
        <div className="formgrid three">
          <Field label="Tên học phần">
            <input required value={c.name} onChange={(e) => patch({ name: e.target.value })} />
          </Field>
          <Field label="Mã môn">
            <input
              required
              value={c.code}
              onChange={(e) => patch({ code: e.target.value.toUpperCase() })}
            />
          </Field>
          <Num
            label="Tín chỉ"
            value={c.credits}
            min={1}
            step={1}
            max={250}
            on={(credits) => patch({ credits })}
          />
          <Field label="Học kỳ">
            <select value={c.term} onChange={(e) => patch({ term: e.target.value })}>
              {ordered(s.terms).map((t) => (
                <option key={t.id} value={t.id}>
                  {termName(t)}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Chế độ">
            <select value={c.mode} onChange={(e) => patch({ mode: e.target.value as Course["mode"] })}>
              {Object.entries(modes).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Loại học phần">
            <select value={+c.elective} onChange={(e) => patch({ elective: !!+e.target.value })}>
              <option value={0}>Bắt buộc</option>
              <option value={1}>Tự chọn</option>
            </select>
          </Field>
        </div>
        {c.mode !== "exempt" && <Parts c={c} on={set} />}
        <details>
          <summary>Nhóm môn, tiên quyết, độ khó và chi phí</summary>
          <div className="formgrid three">
            <Field label="Nhóm môn">
              <input required value={c.group} onChange={(e) => patch({ group: e.target.value })} />
            </Field>
            <Field label="Mã tiên quyết (cách bằng dấu phẩy)">
              <input value={c.pre} onChange={(e) => patch({ pre: e.target.value })} />
            </Field>
            <Num
              label="Độ khó (1–5)"
              min={1}
              step={1}
              max={5}
              value={c.difficulty}
              on={(difficulty) => patch({ difficulty })}
            />
            <Num label="Trần dự tính" value={c.cap} on={(cap) => patch({ cap })} />
            <Num label="Điểm kỳ vọng" value={c.expected} on={(expected) => patch({ expected })} />
            <Num label="Học phí môn (đồng)" max={1e10} value={c.fee} on={(fee) => patch({ fee })} />
            <Num label="Số giờ học lại" max={1000} value={c.hours} on={(hours) => patch({ hours })} />
          </div>
        </details>
        {g && (
          <div className="notice">
            Tổng kết {fmt(g.ten, s.rules.decimals)} · {g.letter} · Hệ 4 {fmt(g.points)}
            {g.below ? " · Vi phạm điểm sàn" : ""}
            {s.courses.some((v) => v.id !== c.id && v.code === c.code)
              ? " · Trùng mã, sẽ áp dụng quy tắc học lại."
              : ""}
          </div>
        )}
        {error && (
          <span role="alert" className="bad">
            {error}
          </span>
        )}
        <div className="actions end">
          {remove && (
            <button
              type="button"
              className="danger"
              onClick={() => {
                if (confirm("Xóa học phần này?")) remove()
              }}
            >
              Xóa môn
            </button>
          )}
          <button type="button" onClick={close}>
            Hủy
          </button>
          <button className="primary">Lưu học phần</button>
        </div>
      </form>
    </Modal>
  )
}
export function Transcript() {
  const { s, term, commit, go, setEdit, setModal, undo, canUndo, canRedo, focus } = useApp()
  const [q, query] = useState(""),
    [filter, setFilter] = useState(
      focus === "@" || focus.endsWith("!") ? term : focus.startsWith("#") ? "to" : "",
    ),
    [status, setStatus] = useState(focus.startsWith("#") ? focus.slice(1).replace("!", "") : ""),
    [sort, order] = useState("recent"),
    [checked, tick] = useState<string[]>([]),
    [bulk, setBulk] = useState("")
  const ts = ordered(s.terms),
    r = s.rules
  const base = summarize(filter === "to" ? scope(s.courses, ts, term) : s.courses, ts, r)
  const rows = (filter === "to" ? base.rows.map((e) => e.c) : s.courses)
    .filter(
      (c) =>
        (filter === "to" || !filter || c.term === filter) &&
        normal(c.code + " " + c.name).includes(normal(q)) &&
        (!status || grade(c, r).letter === status),
    )
    .sort((a, b) =>
      sort === "recent"
        ? ts.findIndex((t) => t.id === b.term) - ts.findIndex((t) => t.id === a.term)
        : sort === "credits"
          ? b.credits - a.credits
          : sort === "grade"
            ? (grade(b, r).ten ?? -1) - (grade(a, r).ten ?? -1)
            : a.name.localeCompare(b.name, "vi"),
    )
  function apply() {
    if (
      !bulk ||
      !checked.length ||
      (bulk === "delete" && !confirm("Xóa " + checked.length + " môn đã chọn?"))
    )
      return
    const courses = s.courses
      .filter((c) => bulk !== "delete" || !checked.includes(c.id))
      .map((c) =>
        !checked.includes(c.id)
          ? c
          : bulk.startsWith("t:")
            ? { ...c, term: bulk.slice(2) }
            : { ...c, mode: bulk as Course["mode"] },
      )
    if (commit({ ...s, courses }, "Đã cập nhật bảng điểm")) tick([])
  }
  return (
    <>
      <div className="title">
        <h1>Bảng điểm</h1>
        <div className="actions">
          <button onClick={() => setModal("import")}>
            <Upload />
            Nhập
          </button>
          <button onClick={() => setModal("export")}>
            <Download />
            Xuất
          </button>
          <button
            className="primary"
            onClick={() => setEdit(blank(filter && filter !== "to" ? filter : term))}
          >
            <Plus />
            Thêm môn
          </button>
        </div>
      </div>
      <article className="card stack">
        <div className="actions">
          <input
            aria-label="Tìm môn"
            value={q}
            placeholder="Tên hoặc mã học phần"
            onChange={(e) => query(e.target.value)}
          />
          <select aria-label="Lọc học kỳ" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">Tất cả học kỳ</option>
            <option value="to">Tích lũy đến kỳ chọn</option>
            {[...ts].reverse().map((t) => (
              <option key={t.id} value={t.id}>
                {termName(t)}
              </option>
            ))}
          </select>
          <select aria-label="Lọc điểm" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Mọi điểm</option>
            {[...r.bands.map((b) => b.letter), "X", "I", "R", "P", "–"].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
          <select aria-label="Sắp xếp" value={sort} onChange={(e) => order(e.target.value)}>
            <option value="recent">Kỳ gần nhất</option>
            <option value="name">Tên A–Z</option>
            <option value="grade">Điểm cao nhất</option>
            <option value="credits">Nhiều tín chỉ</option>
          </select>
        </div>
        <div className="head">
          <div className="actions">
            <button className="link" onClick={() => setModal("terms")}>
              Quản lý học kỳ
            </button>
            <small>{rows.length} học phần</small>
          </div>
          <div className="actions">
            <button className="icon" aria-label="Hoàn tác" disabled={!canUndo} onClick={() => undo()}>
              <Undo2 />
            </button>
            <button className="icon" aria-label="Làm lại" disabled={!canRedo} onClick={() => undo(true)}>
              <Redo2 />
            </button>
            <button className="icon" aria-label="Lịch sử" onClick={() => setModal("history")}>
              <History />
            </button>
          </div>
        </div>
        {!!checked.length && (
          <div className="actions">
            {checked.length} môn
            <select
              aria-label="Thao tác hàng loạt"
              value={bulk}
              onChange={(e) => setBulk(e.target.value)}
            >
              <option value="">Chọn thao tác</option>
              {Object.entries(modes).map(([k, v]) => (
                <option value={k} key={k}>
                  {v}
                </option>
              ))}
              {ts.map((t) => (
                <option key={t.id} value={"t:" + t.id}>
                  Chuyển sang {termName(t)}
                </option>
              ))}
              <option value="delete">Xóa</option>
            </select>
            <button onClick={apply}>Áp dụng</button>
            <button onClick={() => tick([])}>Bỏ chọn</button>
          </div>
        )}
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>
                  <input
                    type="checkbox"
                    aria-label="Chọn tất cả"
                    checked={!!rows.length && rows.every((c) => checked.includes(c.id))}
                    onChange={(e) => tick(e.target.checked ? rows.map((c) => c.id) : [])}
                  />
                </th>
                <th>Học phần</th>
                <th>Học kỳ</th>
                <th>TC</th>
                <th>Hệ 10</th>
                <th>Chữ</th>
                <th>Hệ 4</th>
                <th>Trạng thái</th>
                <th>Sửa</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => {
                const g = grade(c, r),
                  v = ts.find((t) => t.id === c.term)!
                return (
                  <tr key={c.id}>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={"Chọn " + c.name}
                        checked={checked.includes(c.id)}
                        onChange={(e) =>
                          tick(e.target.checked ? [...checked, c.id] : checked.filter((x) => x !== c.id))
                        }
                      />
                    </td>
                    <td>
                      <button className="flat" onClick={() => setEdit(c)}>
                        <Subject c={c} />
                      </button>
                    </td>
                    <td>
                      HK{v.n} · {v.year}
                    </td>
                    <td>{c.credits}</td>
                    <td>{fmt(g.ten, r.decimals)}</td>
                    <td>
                      <Badge value={g.letter} />
                    </td>
                    <td>{fmt(g.points)}</td>
                    <td>
                      {c.mode !== "regular"
                        ? modes[c.mode]
                        : g.ten === null
                          ? "Đang học"
                          : !base.all.some((e) => e.c.id === c.id)
                            ? "Đã thay thế"
                            : g.pass
                              ? "Đạt"
                              : "Trượt"}
                    </td>
                    <td>
                      <div className="row">
                        <button className="icon" aria-label="Sửa" onClick={() => setEdit(c)}>
                          <Pencil />
                        </button>
                        {g.letter === "X" ? (
                          <button className="icon" aria-label="Tính điểm" onClick={() => go(2, c.id)}>
                            <Calculator />
                          </button>
                        ) : (
                          <button
                            className="link"
                            onClick={() => setEdit({ ...c, id: uid(), term, parts: blank(term).parts })}
                          >
                            Học lại
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        {!rows.length && <Empty>Không có học phần phù hợp.</Empty>}
      </article>
    </>
  )
}
export function CalculatorPage() {
  const { s, term, focus, commit } = useApp(),
    r = s.rules
  const [c, set] = useState<Course>(
    () =>
      s.courses.find((x) => x.id === focus) ??
      s.courses.find((x) => x.term === term && x.mode === "regular" && unknown(x).length) ?? {
        ...blank(term),
        code: "CALC",
        name: "Tính thử",
      },
  )
  const [goal, choose] = useState(8.5)
  const valid = course.safeParse(c).success && goal != null && goal >= 0 && goal <= 10
  const [min, max] = valid ? bounds(c, r) : []
  const choices = valid ? solve(c, r, goal) : [],
    parts = unknown(c)
  const next = valid ? [...r.bands].reverse().find((b) => b.min > min.ten!) : null
  return (
    <>
      <div className="title">
        <h1>Tính điểm</h1>
        <Picker />
      </div>
      <div className="split">
        <article className="card stack">
          <Field label="Học phần">
            <select
              value={c.code === "CALC" ? "" : c.id}
              onChange={(e) =>
                set(
                  s.courses.find((x) => x.id === e.target.value) ?? {
                    ...blank(term),
                    name: "Tính thử",
                    code: "CALC",
                  },
                )
              }
            >
              <option value="">Tính thử tự do</option>
              {s.courses
                .filter((x) => !["exempt", "defer", "plan"].includes(x.mode))
                .map((x) => (
                  <option value={x.id} key={x.id}>
                    {x.code} · {x.name} · {termName(s.terms.find((t) => t.id === x.term)!)}
                  </option>
                ))}
            </select>
          </Field>
          <Parts c={c} on={set} />
          <Num label="Mục tiêu hệ 10 (đồng thời qua môn)" value={goal} on={choose} />
          {s.courses.some((x) => x.id === c.id) && (
            <button
              className="primary"
              disabled={!valid}
              onClick={() =>
                commit(
                  { ...s, courses: s.courses.map((x) => (x.id === c.id ? c : x)) },
                  "Đã lưu điểm thành phần",
                )
              }
            >
              Lưu vào bảng điểm
            </button>
          )}
        </article>
        <article className="card stack">
          <h2>Điểm cần đạt</h2>
          {!valid ? (
            <div className="notice warn">Kiểm tra đầu điểm, mục tiêu và tổng trọng số 100%.</div>
          ) : (
            <>
              <div className="notice">
                Khoảng tổng kết{" "}
                <b>
                  {fmt(min.ten, r.decimals)} – {fmt(max.ten, r.decimals)}
                </b>
                {next
                  ? " · Cách " + next.letter + " tối thiểu " + fmt(next.min - min.ten!) + " điểm"
                  : ""}
                {max.below ? " · Đã vi phạm điểm sàn" : ""}
              </div>
              {!choices.length ? (
                <b className="bad">Không thể đạt mục tiêu và qua môn.</b>
              ) : !parts.length ? (
                <b className="good">Đã đạt mục tiêu.</b>
              ) : (
                choices.map((row, i) => (
                  <div key={i} className="strip">
                    <b>{i ? "Cách " + (i + 1) : "Cân bằng"}</b>
                    <span>{row.map((x, j) => parts[j].name + " ≥ " + fmt(x)).join(" · ")}</span>
                  </div>
                ))
              )}
              <small>Bước 0,01. Mỗi dòng là một tổ hợp. Các mốc dưới đây dùng phương án cân bằng.</small>
              <table>
                <thead>
                  <tr>
                    <th>Mức</th>
                    <th>Từ</th>
                    <th>Điểm còn lại</th>
                  </tr>
                </thead>
                <tbody>
                  {(c.mode === "pass"
                    ? [{ letter: "P", min: r.passOnly }]
                    : r.bands.filter((b) => b.letter !== "F")
                  ).map((b) => {
                    const v = solve(c, r, b.min)[0]
                    return (
                      <tr key={b.letter}>
                        <td>
                          <Badge value={b.letter} />
                        </td>
                        <td>{b.min}</td>
                        <td>{v ? (v.length ? v.join(" / ") : "Đã đạt") : "Không thể"}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </>
          )}
        </article>
      </div>
    </>
  )
}
