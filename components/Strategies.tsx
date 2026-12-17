import { retakes } from "../lib/RetakePlanner"
import { useMemo, useState } from "react"
import { Plus, Trash2, Pencil, Copy, Save } from "lucide-react"
import { blank, direct, uid, type Course } from "@/lib/model"
import { grade, pending, summarize } from "@/lib/GPAEngine"
import { fill, unknown } from "@/lib/GradeCalculator"
import { fmt, delta, round } from "@/lib/GradingRules"
import { simulate } from "@/lib/Simulator"
import { objectives, plan, type Goal, type Aim } from "@/lib/Optimizer"
import { useApp } from "./store"
import { EditCourse } from "./Transcript"
import { Field, Num, Picker, Empty, Subject, Badge } from "./UI"
import { priorities } from "@/lib/StudyPlanner"
export function Simulator() {
  const { s, commit, term, notify } = useApp(),
    r = s.rules
  const [draft, set] = useState(() => structuredClone(s.courses)),
    [name, rename] = useState("Kịch bản 1"),
    [id, select] = useState(""),
    [edit, open] = useState<Course | null>(null)
  const [all, toggle] = useState(false)
  const base = summarize(s.courses, s.terms, r),
    est = simulate(draft, s.terms, r),
    a = simulate(draft, s.terms, r, "min"),
    b = simulate(draft, s.terms, r, "max")
  function change(c: Course) {
    set(draft.map((x) => (x.id === c.id ? c : x)))
  }
  function save(copy = false) {
    const key = copy || !id ? uid() : id,
      value = { name: name + (copy ? " · Bản sao" : ""), id: key, courses: draft, terms: s.terms }
    if (
      commit(
        { ...s, scenarios: [...s.scenarios.filter((x) => x.id !== key), value] },
        "Đã lưu kịch bản riêng",
      )
    ) {
      select(key)
      rename(value.name)
    }
  }
  function reset() {
    set(structuredClone(s.courses))
    rename("Kịch bản " + (s.scenarios.length + 1))
    select("")
  }
  return (
    <>
      <div className="title">
        <h1>Mô phỏng GPA</h1>
        <Picker />
      </div>
      <div className="metrics">
        {["CPA đã ghi", "Thấp nhất", "Kỳ vọng", "Cao nhất"].map((v, i) => (
          <article className={"metric " + (i === 2 ? "feature" : "")} key={v}>
            {v}
            <div className="number">{fmt([base, a, est, b][i].gpa)}</div>
          </article>
        ))}
      </div>
      <div className="stack">
        <article className="card stack">
          <div className="head">
            <h2>Môn giả định</h2>
            <button className="primary" onClick={() => open(blank(term))}>
              <Plus />
              Thêm môn
            </button>
          </div>
          <small>
            Chỉ sửa bản mô phỏng. Thanh trượt thay đồng thời các đầu điểm còn thiếu. Với môn đã có điểm,
            thanh trượt thay tổng kết giả định. Δ tính khi bỏ riêng thay đổi đó.
          </small>
          <div className="actions">
            <button onClick={() => toggle(!all)}>{all ? "Chỉ kỳ chọn" : "Hiện mọi kỳ"}</button>
            <button onClick={reset}>Tạo lại từ bảng điểm</button>
          </div>
          {draft
            .filter((c) => all || c.term === term)
            .map((c) => {
              const possible = pending(c),
                g = grade(
                  possible
                    ? fill(
                        c,
                        unknown(c).map(() => Math.min(c.cap, c.expected)),
                      )
                    : c,
                  r,
                )
              const orig = s.courses.find((x) => x.id === c.id),
                without = simulate(
                  [...draft.filter((x) => x.id !== c.id), ...(orig ? [orig] : [])],
                  s.terms,
                  r,
                )
              return (
                <div className="simrow" key={c.id}>
                  <Subject c={c} />
                  <input
                    type="range"
                    min="0"
                    step=".1"
                    max={possible ? c.cap : 10}
                    aria-label={"Mô phỏng " + c.name}
                    value={possible ? Math.min(c.cap, c.expected) : (g.ten ?? 0)}
                    onChange={(e) =>
                      change(
                        possible
                          ? { ...c, expected: +e.target.value }
                          : { ...c, mode: "regular", parts: direct(+e.target.value) },
                      )
                    }
                  />
                  <b>{fmt(g.ten, 1)}</b>
                  <Badge value={g.letter} />
                  <span>Δ {delta((est.gpa ?? 0) - (without.gpa ?? 0))}</span>
                  <div className="row">
                    <button className="icon" aria-label="Sửa giả định" onClick={() => open(c)}>
                      <Pencil />
                    </button>
                    <button
                      className="icon"
                      aria-label="Xóa giả định"
                      onClick={() => set(draft.filter((x) => x.id !== c.id))}
                    >
                      <Trash2 />
                    </button>
                  </div>
                </div>
              )
            })}
          <div className="actions">
            <input value={name} aria-label="Tên kịch bản" onChange={(e) => rename(e.target.value)} />
            <button className="primary" onClick={() => save()}>
              <Save />
              Lưu kịch bản
            </button>
            <button onClick={() => save(true)}>
              <Copy />
              Nhân bản
            </button>
          </div>
        </article>
        <article className="card stack">
          <h2>So sánh kịch bản</h2>
          {s.scenarios.length ? (
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>Kịch bản</th>
                    <th>Thấp</th>
                    <th>Kỳ vọng</th>
                    <th>Cao</th>
                    <th>Δ CPA</th>
                    <th>Xóa</th>
                  </tr>
                </thead>
                <tbody>
                  {s.scenarios.map((v) => (
                    <tr key={v.id}>
                      <td>
                        <button
                          className="link"
                          onClick={() => {
                            if (v.terms.some((t) => !s.terms.some((o) => o.id === t.id)))
                              return notify("Kỳ gốc đã bị xóa. Vẫn có thể xem kết quả so sánh.")
                            select(v.id)
                            set(v.courses)
                            rename(v.name)
                            toggle(true)
                          }}
                        >
                          {v.name}
                        </button>
                      </td>
                      {(["min", "expected", "max"] as const).map((k) => (
                        <td key={k}>{fmt(simulate(v.courses, v.terms, r, k).gpa)}</td>
                      ))}
                      <td>{delta((simulate(v.courses, v.terms, r).gpa ?? 0) - (base.gpa ?? 0))}</td>
                      <td>
                        <button
                          className="icon"
                          aria-label="Xóa kịch bản"
                          onClick={() => {
                            if (confirm("Xóa kịch bản?")) {
                              commit(
                                { ...s, scenarios: s.scenarios.filter((x) => x.id !== v.id) },
                                "Đã xóa kịch bản",
                              )
                              if (v.id === id) reset()
                            }
                          }}
                        >
                          <Trash2 />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty>Lưu phương án đầu tiên để so sánh.</Empty>
          )}
        </article>
      </div>
      {edit && (
        <EditCourse
          scenario
          original={edit}
          close={() => open(null)}
          save={(c) => {
            if (draft.some((x) => x.id !== c.id && x.code === c.code && x.term === c.term))
              return notify("Trùng mã trong kỳ. Để học lại, chọn kỳ khác.")
            if (draft.some((x) => x.id !== c.id && x.code === c.code && x.credits !== c.credits))
              return notify("Số tín chỉ phải khớp giữa các lần học.")
            set([...draft.filter((x) => x.id !== c.id), c])
            open(null)
          }}
        />
      )}
    </>
  )
}
export function Strategy({ repeat = false }: { repeat?: boolean }) {
  const { s, term, commit, setEdit, go } = useApp(),
    [goal, choose] = useState<Goal>("cumulative"),
    [aim, setAim] = useState<Aim>(repeat ? "count" : "effort"),
    [targets, set] = useState(s.goals)
  const n = targets[goal],
    valid = n != null && n >= 0 && n <= 4
  const x = useMemo(
    () => (repeat ? retakes(s, n, aim) : plan(s, term, goal, aim, n)),
    [s, term, goal, n, aim, repeat],
  )
  const list = priorities(s, Date.now())
  return (
    <>
      <div className="title">
        <h1>{repeat ? "Học cải thiện" : "Tối ưu GPA"}</h1>
        {!repeat && <Picker />}
      </div>
      <div className="stack">
        <article className="card stack">
          <div className="formgrid three">
            {!repeat && (
              <Field label="Phạm vi">
                <select value={goal} onChange={(e) => choose(e.target.value as Goal)}>
                  <option value="semester">Học kỳ</option>
                  <option value="cumulative">Tích lũy đến kỳ chọn</option>
                  <option value="graduation">Tốt nghiệp</option>
                </select>
              </Field>
            )}
            <Num label="GPA mục tiêu" value={n} max={4} on={(v) => set({ ...targets, [goal]: v })} />
            <Field label="Ưu tiên">
              <select value={aim} onChange={(e) => setAim(e.target.value as Aim)}>
                {Object.entries(objectives).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <div className="head">
            <div>
              Hiện tại <b>{fmt(x.base.gpa)}</b> · Tối đa <b>{fmt(x.peak.gpa)}</b>
            </div>
            <button
              className="link"
              disabled={!valid}
              onClick={() => commit({ ...s, goals: targets }, "Đã lưu mục tiêu")}
            >
              Lưu mục tiêu
            </button>
          </div>
          {"required" in x && (
            <p>
              {x.required !== null
                ? "Cần trung bình được công nhận khoảng " +
                  fmt(x.required, 3) +
                  " / 4 trên " +
                  (x.add + x.repeat) +
                  " tín chỉ (gồm " +
                  x.repeat +
                  " TC học lại hoặc cải thiện, trước làm tròn)."
                : "Không có tín chỉ mới."}{" "}
              {x.left > 0
                ? "Kịch bản trần giả định " + x.left + " TC chưa khai báo đạt điểm hệ 4 tối đa."
                : ""}{" "}
              Mức thấp nhất trong các phương án xét {fmt(x.minimum)}
              {x.left ? " (giả định 0 điểm cho tín chỉ chưa nhập)" : ""}.
            </p>
          )}
          {"blocked" in x && x.blocked && (
            <p className="bad">
              Có môn không thể qua trong trần hiện tại. Đạt GPA riêng vẫn chưa đủ để tốt nghiệp.
            </p>
          )}
          <div className={"notice " + (!x.possible ? "warn" : "")}>
            {!valid
              ? "Nhập mục tiêu từ 0 đến 4."
              : x.base.gpa === null && x.peak.gpa === null
                ? "Chưa có dữ liệu để tính GPA."
                : x.possible
                  ? "Có thể đạt mục tiêu " + fmt(n) + " trong các giới hạn đã nhập."
                  : "Không thể đạt " +
                    fmt(n) +
                    ". Mục tiêu thay thế cao nhất là " +
                    fmt(x.peak.gpa) +
                    "."}
            {x.limited ? " Tổ hợp quá lớn, chỉ hiển thị trần." : ""}
          </div>
          <small>
            {repeat
              ? "Chỉ tính phần điểm tăng của cùng mã môn. Trần từng môn lấy từ hồ sơ."
              : "Ít công sức xét điểm cũ cùng nhóm và độ khó. An toàn ưu tiên điểm cách xa trần và tránh F. Ít môn đếm các môn cần vượt kỳ vọng. Chỉ xét F nếu không thể qua môn với trần điểm đã đặt."}
          </small>
        </article>
        {valid &&
          x.paths.map((p, i) => {
            const choices = p.choices.filter((o) => !repeat || o.count)
            return choices.length ? (
              <article className="card stack" key={i}>
                <div className="head">
                  <h2>
                    {x.possible ? "Phương án " + (i + 1) : "Phương án tối đa"} · {fmt(p.gpa)}
                  </h2>
                  <b>
                    {choices.length} môn · {choices.reduce((a, b) => a + b.c.credits, 0)} TC
                  </b>
                </div>
                {choices.map((o) => (
                  <div className="strip" key={o.c.id}>
                    <Subject c={o.c} />
                    <span>
                      {repeat ? "Tổng kết" : "Điểm còn thiếu"} ≥ {o.requirement.join(" / ")}
                    </span>
                    <Badge value={o.letter} />
                  </div>
                ))}
                {repeat && (
                  <small>
                    {choices.every((o) => o.c.fee)
                      ? "Chi phí " +
                        choices.reduce((a, b) => a + b.c.fee, 0).toLocaleString("vi-VN") +
                        " đ"
                      : "Chưa đủ học phí"}{" "}
                    ·{" "}
                    {choices.every((o) => o.c.hours)
                      ? choices.reduce((a, b) => a + b.c.hours, 0) + " giờ"
                      : "Chưa đủ số giờ"}{" "}
                  </small>
                )}
              </article>
            ) : null
          })}
        {"left" in x && x.left > 0 && valid && (
          <article className="card stack">
            <h2>GPA cần cho các môn chưa khai báo</h2>
            <p>
              Với phương án đầu tiên, cần trung bình{" "}
              {fmt(
                Math.max(0, (n * (x.base.credits + x.add) - x.paths[0].points + x.future) / x.left),
                3,
              )}{" "}
              trên {x.left} TC còn lại để chạm mục tiêu trước làm tròn.
            </p>
          </article>
        )}
        {"groups" in x ? (
          <article className="card stack">
            <h2>Tác động của từng lần cải thiện</h2>
            {x.groups.map((group) => {
              const c = group[0].c
              return (
                <div className="strip" key={c.id}>
                  <button className="flat" onClick={() => setEdit(c)}>
                    <Subject c={c} />
                  </button>
                  <span>
                    {group
                      .slice(1)
                      .map(
                        (v) =>
                          v.letter +
                          " " +
                          delta(
                            round((x.base.weighted + v.gain) / x.base.credits, s.rules.gpaDigits) -
                              x.base.gpa!,
                          ),
                      )
                      .join(" · ")}
                  </span>
                  <small>
                    {c.fee ? c.fee.toLocaleString("vi-VN") + " đ" : ""} {c.hours ? c.hours + " giờ" : ""}
                  </small>
                </div>
              )
            })}
            {!x.groups.length && <Empty>Không tìm thấy môn có thể nâng điểm.</Empty>}
          </article>
        ) : (
          <article className="card stack">
            <h2>Thứ tự ưu tiên ôn tập</h2>
            {list.map((a) => (
              <button key={a.c.id} className="event" onClick={() => go(2, a.c.id)}>
                <Subject c={a.c} />
                <span>
                  {a.c.credits} TC · Độ khó {a.c.difficulty}/5 ·{" "}
                  {a.due ? a.left + " ngày" : "Chưa có lịch"}
                  <small>
                    {a.pass === null
                      ? "Không thể qua với trần hiện tại"
                      : a.need === null
                        ? "Khó đạt hạng mục tiêu"
                        : "Cần " + a.need + " để đạt " + a.target.letter}
                    {a.next ? " · Cách " + a.next.letter + " khoảng " + a.gap + " điểm" : ""} · 1 bậc hệ
                    4 ≈ {fmt(a.gain, 3)} CPA
                  </small>
                </span>
              </button>
            ))}
            {!list.length && <Empty>Chưa có học phần cần ôn.</Empty>}
          </article>
        )}
      </div>
    </>
  )
}
