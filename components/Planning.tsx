import { useEffect, useState } from "react"
import { CheckCircle2, Circle, Plus, Send, MessageCircle, CalendarClock } from "lucide-react"
import { useApp } from "./store"
import { Picker, Empty, Field, Num, Modal, Bar, Subject } from "./UI"
import { type Schedule, uid, blank } from "@/lib/model"
import { scope, summarize } from "@/lib/GPAEngine"
import { graduation, scholarship } from "@/lib/GraduationPlanner"
import { priorities } from "@/lib/StudyPlanner"
import { fmt } from "@/lib/GradingRules"
import { advise } from "@/lib/AIAdvisor"
import { headers } from "@/lib/Sync"
export function Graduation() {
  const { s, term, commit, setEdit } = useApp(),
    [p, update] = useState(s.program),
    [a, set] = useState(s.scholarship)
  const data = { ...s, program: p, scholarship: a }
  const base = summarize(s.courses, s.terms, s.rules),
    sem = summarize(scope(s.courses, s.terms, term, true), s.terms, s.rules)
  const g = graduation(data, base),
    checks = scholarship(data, sem)
  return (
    <>
      <div className="title">
        <h1>Lộ trình tốt nghiệp</h1>
        <Picker />
      </div>
      <div className="split">
        <div className="stack">
          <article className="card stack">
            <div className="head">
              <h2>{p.name}</h2>
              <b>
                {base.passed} / {p.total} TC
              </b>
            </div>
            <Bar percent={(100 * (p.total - g.left)) / p.total} />
            <p>
              Thiếu {g.requiredLeft} TC bắt buộc và {g.electiveLeft} TC tự chọn.
            </p>
            {!!g.missing.length && (
              <div className="notice warn">Môn bắt buộc chưa đạt · {g.missing.join(", ")}</div>
            )}
            {g.blocked.map((c) => (
              <p key={c.id}>
                {c.code} cần hoàn thành điều kiện tiên quyết {c.pre}
              </p>
            ))}
            <button onClick={() => setEdit({ ...blank(term), mode: "plan" })}>
              <Plus />
              Thêm môn dự kiến
            </button>
            <h3>GPA dự kiến từng kỳ</h3>
            {g.balance > 0 && (
              <b className="bad">Nguy cơ chậm tốt nghiệp · Còn dư {g.balance} TC sau kỳ cuối.</b>
            )}
            <table>
              <thead>
                <tr>
                  <th>Kỳ tới</th>
                  <th>TC</th>
                  <th>GPA cần</th>
                  <th>CPA</th>
                </tr>
              </thead>
              <tbody>
                {g.route.map((row, i) => (
                  <tr key={i}>
                    <td>+{i + 1}</td>
                    <td>{row.cr}</td>
                    <td>{fmt(row.mean, 3)}</td>
                    <td>{fmt(row.projected)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>
              Dự tính {g.level} {g.reduced ? "· Đã xét điều kiện hạ hạng" : ""}. Giả định ưu tiên học lại{" "}
              {g.repeats} TC bắt buộc trượt trước, phần còn lại có GPA và hoàn thành đúng hạn.
            </p>
            {(g.route.at(-1)?.projected ?? base.gpa ?? 0) < s.goals.graduation && (
              <b className="bad">Lộ trình này chưa đạt GPA mục tiêu.</b>
            )}
            {!p.outputs && <b className="orange">Chưa xác nhận chuẩn đầu ra và chứng chỉ.</b>}
            <small>
              Chỉ là dự báo học lực. Kiểm tra thêm chuẩn đầu ra, quốc phòng, thể chất và điều kiện xét
              tốt nghiệp với trường.
            </small>
          </article>
          <article className="card stack">
            <h2>Học bổng · {a.name}</h2>
            <small>Học kỳ đang chọn · Tiêu chí tự cấu hình</small>
            {checks.map(([ok, label], i) => (
              <div className="row" key={i}>
                {ok ? <CheckCircle2 className="good" /> : <Circle />}
                {label}
              </div>
            ))}
            <b>{checks.every((v) => v[0]) ? "Đủ tiêu chí đã nhập" : "Thiếu tiêu chí hoặc dữ liệu"}</b>
          </article>
        </div>
        <form
          className="card stack"
          onSubmit={(e) => {
            e.preventDefault()
            commit(data, "Đã lưu chương trình và học bổng")
          }}
        >
          <h2>Chương trình đào tạo</h2>
          <Field label="Tên ngành">
            <input required value={p.name} onChange={(e) => update({ ...p, name: e.target.value })} />
          </Field>
          <div className="formgrid">
            {(
              [
                ["total", "Tổng TC", 250],
                ["elective", "TC tự chọn", 250],
                ["capacity", "TC tối đa/kỳ", 250],
                ["termsLeft", "Kỳ còn lại", 30],
                ["retaken", "TC buộc học lại", 250],
                ["conduct", "Điểm rèn luyện", 100],
              ] as const
            ).map(([k, label, max]) => (
              <Num
                key={k}
                label={label}
                optional={k === "conduct"}
                max={max}
                step={1}
                value={p[k]}
                on={(v) => update({ ...p, [k]: v })}
              />
            ))}
          </div>
          <Field label="Mã môn bắt buộc khác (cách bằng dấu phẩy)">
            <input value={p.prereqs} onChange={(e) => update({ ...p, prereqs: e.target.value })} />
          </Field>
          <label>
            <input
              type="checkbox"
              checked={p.discipline}
              onChange={(e) => update({ ...p, discipline: e.target.checked })}
            />{" "}
            Kỷ luật từ cảnh cáo
          </label>
          <label>
            <input
              type="checkbox"
              checked={p.outputs}
              onChange={(e) => update({ ...p, outputs: e.target.checked })}
            />{" "}
            Đã kiểm tra đủ chuẩn đầu ra và chứng chỉ
          </label>
          <h3>Điều kiện học bổng</h3>
          <Field label="Tên học bổng">
            <input required value={a.name} onChange={(e) => set({ ...a, name: e.target.value })} />
          </Field>
          <div className="formgrid">
            {(
              [
                ["gpa", "GPA", 4],
                ["credits", "TC đạt", 250],
                ["conduct", "Rèn luyện", 100],
              ] as const
            ).map(([k, label, max]) => (
              <Num key={k} label={label} max={max} value={a[k]} on={(v) => set({ ...a, [k]: v })} />
            ))}
          </div>
          <label>
            <input
              type="checkbox"
              checked={a.noFail}
              onChange={(e) => set({ ...a, noFail: e.target.checked })}
            />{" "}
            Không trượt môn
          </label>
          <Field label="Điều kiện bổ sung">
            <input value={a.other} onChange={(e) => set({ ...a, other: e.target.value })} />
          </Field>
          {a.other && (
            <label>
              <input
                type="checkbox"
                checked={a.confirmed}
                onChange={(e) => set({ ...a, confirmed: e.target.checked })}
              />{" "}
              Đã đáp ứng điều kiện bổ sung
            </label>
          )}
          <button className="primary">Lưu chương trình và học bổng</button>
        </form>
      </div>
    </>
  )
}
export function Study() {
  const { s, focus, commit, go, setModal } = useApp(),
    [now, time] = useState(Date.now()),
    [edit, set] = useState<Schedule | undefined>(() => s.events.find((x) => x.id === focus)),
    [filter, choose] = useState("")
  useEffect(() => {
    const id = setInterval(() => time(Date.now()), 30000)
    return () => clearInterval(id)
  }, [])
  const events = [...s.events]
    .sort((a, b) => +a.done - +b.done || a.when.localeCompare(b.when))
    .filter((e) => !filter || e.type === filter)
  const kinds = ["Thi", "Lịch học", "Deadline", "Ôn tập"] as const
  const progress = s.events.filter((x) => x.done).length
  function add(code = "", title = "") {
    const d = new Date(now + 86400000)
    set({
      id: uid(),
      code,
      title,
      note: "",
      done: false,
      when: new Date(+d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16),
      type: code ? "Ôn tập" : "Thi",
    })
  }
  return (
    <>
      <div className="title">
        <h1>Kế hoạch học tập</h1>
        <button className="primary" onClick={() => add()}>
          <Plus />
          Thêm lịch
        </button>
      </div>
      <div className="split">
        <article className="card stack">
          <div className="head">
            <h2>Lịch và nhiệm vụ</h2>
            <select
              className="smallselect"
              aria-label="Loại lịch"
              onChange={(e) => choose(e.target.value)}
            >
              <option value="">Tất cả</option>
              {kinds.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </div>
          <small>
            Đã hoàn thành {progress} / {s.events.length}
          </small>
          <Bar percent={(progress * 100) / (s.events.length || 1)} />
          {events.map((e) => {
            const diff = Math.ceil((+new Date(e.when) - now) / 60000)
            return (
              <div key={e.id} className="row">
                <input
                  type="checkbox"
                  aria-label={"Hoàn thành " + e.title}
                  checked={e.done}
                  onChange={() =>
                    commit(
                      {
                        ...s,
                        events: s.events.map((x) => (x.id === e.id ? { ...x, done: !e.done } : x)),
                      },
                      "Đã cập nhật tiến độ",
                    )
                  }
                />
                <button className="event" onClick={() => set(e)}>
                  <span className="grow">
                    {e.title}
                    <small>
                      {e.type} ·{" "}
                      {new Date(e.when).toLocaleString("vi-VN", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </small>
                    <small>{e.note}</small>
                  </span>
                  <span className={"tag " + (diff < 0 && !e.done ? "red" : "purple")}>
                    {e.done
                      ? "Xong"
                      : diff < 0
                        ? "Quá hạn"
                        : Math.floor(diff / 1440) +
                          "n " +
                          Math.floor((diff % 1440) / 60) +
                          "g " +
                          (diff % 60) +
                          "p"}
                  </span>
                </button>
              </div>
            )
          })}
          {!events.length && (
            <Empty>
              <CalendarClock /> Chưa có lịch phù hợp.
            </Empty>
          )}
        </article>
        <article className="card stack">
          <div className="head">
            <h2>Giờ ôn mỗi tuần</h2>
            <button className="link" onClick={() => setModal("goals")}>
              {s.goals.hours} giờ · Sửa
            </button>
          </div>
          <small>Phân bổ theo tín chỉ, điểm cần, độ khó, cơ hội nâng hạng và lịch gần nhất.</small>
          {priorities(s, now).map((x) => (
            <div className="stack compact" key={x.c.id}>
              <div className="head">
                <Subject c={x.c} />
                <b>{x.hours} giờ</b>
              </div>
              <Bar percent={(100 * x.hours) / (s.goals.hours || 1)} />
              <small>
                {x.pass === null
                  ? "Không thể qua môn trong giới hạn."
                  : "Để qua môn cần " + x.pass + " mỗi đầu điểm."}{" "}
                {x.need === null
                  ? "Vượt trần mục tiêu."
                  : "Để đạt " + x.target.letter + " cần " + x.need + "."}
              </small>
              <div className="actions">
                <button className="link" onClick={() => go(2, x.c.id)}>
                  Tính điểm
                </button>
                <button className="link" onClick={() => add(x.c.code, "Ôn " + x.c.name)}>
                  Lên lịch ôn
                </button>
              </div>
            </div>
          ))}
        </article>
      </div>
      {edit && (
        <Modal title="Lịch học tập" close={() => set(undefined)}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              if (
                commit(
                  { ...s, events: [...s.events.filter((v) => v.id !== edit.id), edit] },
                  "Đã lưu lịch",
                )
              )
                set(undefined)
            }}
          >
            <Field label="Tên sự kiện">
              <input
                required
                value={edit.title}
                onChange={(e) => set({ ...edit, title: e.target.value })}
              />
            </Field>
            <Field label="Thời gian">
              <input
                type="datetime-local"
                required
                value={edit.when}
                onChange={(e) => set({ ...edit, when: e.target.value })}
              />
            </Field>
            <Field label="Loại">
              <select
                value={edit.type}
                onChange={(e) => set({ ...edit, type: e.target.value as Schedule["type"] })}
              >
                {kinds.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </Field>
            <Field label="Liên kết học phần">
              <select value={edit.code} onChange={(e) => set({ ...edit, code: e.target.value })}>
                <option value="">Không liên kết</option>
                {[...new Map(s.courses.map((c) => [c.code, c])).values()].map((c) => (
                  <option key={c.id} value={c.code}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Phòng học, nội dung">
              <input value={edit.note} onChange={(e) => set({ ...edit, note: e.target.value })} />
            </Field>
            <div className="actions end">
              {s.events.some((x) => x.id === edit.id) && (
                <button
                  className="danger"
                  type="button"
                  onClick={() => {
                    if (confirm("Xóa sự kiện?")) {
                      commit({ ...s, events: s.events.filter((e) => e.id !== edit.id) }, "Đã xóa lịch")
                      set(undefined)
                    }
                  }}
                >
                  Xóa
                </button>
              )}
              <button className="primary">Lưu lịch</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
export function Advisor() {
  const { s, term, features, demo } = useApp(),
    [messages, show] = useState<string[]>([]),
    [q, set] = useState(""),
    [ai, switchAI] = useState(false),
    [busy, wait] = useState(false)
  async function ask(question: string) {
    if (!question.trim() || busy) return
    const facts = advise(s, term, question, Date.now())
    set("")
    wait(true)
    let extra = ""
    if (ai)
      try {
        const res = await fetch("/api/adapter", {
          method: "POST",
          headers,
          body: JSON.stringify({ kind: "advisor", question, facts }),
        })
        const data = (await res.json()) as { message?: string }
        if (!res.ok || !data.message) throw Error()
        extra = "\n\nDiễn giải AI · Kiểm tra theo kết quả trên\n" + data.message
      } catch {
        extra = "\nDịch vụ AI chưa phản hồi."
      }
    show([...messages, question, facts + extra])
    wait(false)
  }
  return (
    <>
      <div className="title">
        <h1>AI Advisor</h1>
        <Picker />
      </div>
      <article className="card stack advisor">
        <div className="row">
          <span className="sq tone0">
            <MessageCircle />
          </span>
          <h2>Cố vấn học tập</h2>
        </div>
        <p>
          {demo ? "Hồ sơ mẫu" : "Bảng điểm cá nhân"} ·{" "}
          {ai ? "Kết quả kèm diễn giải AI" : "Tra cứu cục bộ bằng công thức và từ khóa"}
        </p>
        {features.advisor && !demo && (
          <label>
            <input type="checkbox" checked={ai} onChange={(e) => switchAI(e.target.checked)} /> Gửi câu
            hỏi và kết quả tính cho dịch vụ AI đã cấu hình
          </label>
        )}
        <div className="actions">
          {[
            "GPA hiện tại",
            "Cần gì để đạt mục tiêu?",
            "Ưu tiên ôn tập",
            "Học cải thiện",
            "Học bổng",
            "Tốt nghiệp",
            "Lịch thi",
            "Quy chế",
          ].map((v) => (
            <button key={v} onClick={() => ask(v)}>
              {v}
            </button>
          ))}
        </div>
        <div className="stack" aria-live="polite">
          {messages.map((v, i) => (
            <div key={i} className={i % 2 ? "notice" : "question"}>
              {v}
            </div>
          ))}
        </div>
        <form
          className="row"
          onSubmit={(e) => {
            e.preventDefault()
            void ask(q)
          }}
        >
          <input
            aria-label="Câu hỏi"
            maxLength={500}
            placeholder="Nhập câu hỏi hoặc mã môn kèm hạng cần đạt…"
            value={q}
            onChange={(e) => set(e.target.value)}
          />
          <button className="primary" disabled={busy || !q.trim()}>
            <Send />
            Gửi
          </button>
        </form>
      </article>
    </>
  )
}
