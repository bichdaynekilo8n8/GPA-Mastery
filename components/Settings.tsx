import { storageKey } from "@/lib/platform"
import { useState } from "react"
import { Plus, Trash2, Download, Upload, History } from "lucide-react"
import { extended, ute } from "@/lib/GradingRules"
import { ordered, uid, type Term } from "@/lib/model"
import { Field, Num, Modal } from "./UI"
import { useApp } from "./store"
export function Goals() {
  const { s, setModal, commit } = useApp(),
    [g, set] = useState(s.goals)
  return (
    <Modal title="Mục tiêu học tập" close={() => setModal("")}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          if (commit({ ...s, goals: g }, "Đã cập nhật mục tiêu")) setModal("")
        }}
      >
        {(
          [
            ["semester", "GPA học kỳ"],
            ["cumulative", "GPA tích lũy"],
            ["graduation", "GPA tốt nghiệp"],
            ["hours", "Giờ ôn mỗi tuần"],
          ] as const
        ).map(([k, v]) => (
          <Num
            key={k}
            label={v}
            value={g[k]}
            max={k === "hours" ? 168 : 4}
            on={(x) => set({ ...g, [k]: x })}
          />
        ))}
        <button className="primary">Lưu mục tiêu</button>
      </form>
    </Modal>
  )
}
export function Terms() {
  const { s, setModal, commit, setTerm } = useApp(),
    [terms, set] = useState(ordered(s.terms)),
    [err, error] = useState("")
  function patch(i: number, p: Partial<Term>) {
    set(terms.map((v, j) => (j === i ? { ...v, ...p } : v)))
  }
  return (
    <Modal title="Năm học và học kỳ" close={() => setModal("")}>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          if (commit({ ...s, terms }, "Đã lưu học kỳ")) {
            setTerm(ordered(terms).at(-1)!.id)
            setModal("")
          } else error("Kiểm tra năm học hoặc học kỳ bị trùng.")
        }}
      >
        {terms.map((t, i) => (
          <div key={t.id} className="row">
            <Num
              label="Năm bắt đầu"
              min={1900}
              max={2200}
              step={1}
              value={t.year}
              on={(year) => patch(i, { year })}
            />
            <Num label="Học kỳ" min={1} max={6} step={1} value={t.n} on={(n) => patch(i, { n })} />
            <button
              type="button"
              className="icon"
              aria-label="Xóa kỳ"
              onClick={() =>
                s.courses.some((c) => c.term === t.id)
                  ? error("Chuyển hoặc xóa các môn trong kỳ trước.")
                  : set(terms.filter((x) => x.id !== t.id))
              }
              disabled={terms.length === 1}
            >
              <Trash2 />
            </button>
          </div>
        ))}
        {err && <span className="bad">{err}</span>}
        <div className="actions">
          <button
            type="button"
            onClick={() => {
              const last = terms.at(-1)!
              set([
                ...terms,
                { id: uid(), year: last.year + (last.n >= 2 ? 1 : 0), n: last.n >= 2 ? 1 : last.n + 1 },
              ])
            }}
          >
            <Plus />
            Thêm kỳ
          </button>
          <button className="primary">Lưu học kỳ</button>
        </div>
      </form>
    </Modal>
  )
}
export function Settings() {
  const {
      s,
      commit,
      english,
      language,
      dark,
      toggle,
      demo,
      open,
      sync,
      cloud,
      synchronize,
      resolveCloud,
      setModal,
    } = useApp(),
    [r, set] = useState(s.rules),
    [name, rename] = useState(s.name),
    [trusted, trust] = useState(() => localStorage[storageKey("trusted")] === "yes")
  const source = r.source
  return (
    <>
      <div className="title">
        <h1>Cài đặt</h1>
        <button onClick={language}>{english ? "Tiếng Việt" : "English · Navigation"}</button>
      </div>
      <div className="split">
        <div className="stack">
          <article className="card stack">
            <h2>
              {name} · {sync}
            </h2>
            <Field label="Tên hiển thị">
              <input value={name} onChange={(e) => rename(e.target.value)} />
            </Field>
            <div className="actions">
              <button onClick={() => commit({ ...s, name }, "Đã lưu tên")}>Lưu tên</button>
              <button onClick={toggle}>{dark ? "Giao diện sáng" : "Giao diện tối"}</button>
            </div>
            <div className="notice">
              {demo
                ? "Bạn đang dùng hồ sơ minh họa. Thay đổi ở đây không ảnh hưởng hồ sơ cá nhân."
                : "Hồ sơ cá nhân. Dữ liệu cục bộ nằm trên trình duyệt này. Dùng hồ sơ trình duyệt riêng nếu dùng chung máy."}
            </div>
            <button className="primary" onClick={() => open(!demo)}>
              {demo ? "Mở hồ sơ cá nhân" : "Xem dữ liệu mẫu"}
            </button>
            {cloud && (
              <>
                <label>
                  <input
                    type="checkbox"
                    checked={trusted}
                    onChange={(e) => {
                      trust(e.target.checked)
                      localStorage[storageKey("trusted")] = e.target.checked ? "yes" : "no"
                      if (!e.target.checked) delete localStorage[storageKey("last")]
                      else void open(false)
                    }}
                  />{" "}
                  Thiết bị riêng tư · Cho phép mở hồ sơ ngoại tuyến
                </label>
                {sync === "Xung đột" ? (
                  <div className="stack">
                    <p>Thiết bị khác vừa lưu. Xuất bản sao trước khi chọn một phiên bản.</p>
                    <button
                      onClick={() => {
                        if (confirm("Thay bản cục bộ bằng dữ liệu máy chủ?")) void resolveCloud()
                      }}
                    >
                      Dùng bản máy chủ
                    </button>
                    <button
                      onClick={() => {
                        if (confirm("Thay bản máy chủ bằng bản cục bộ?")) void synchronize(true)
                      }}
                    >
                      Dùng bản cục bộ
                    </button>
                  </div>
                ) : (
                  <button onClick={() => synchronize()}>Đồng bộ ngay</button>
                )}
              </>
            )}
          </article>
          <article className="card stack">
            <h2>Quản lý dữ liệu</h2>
            <div className="actions">
              <button onClick={() => setModal("terms")}>Học kỳ</button>
              <button onClick={() => setModal("goals")}>Mục tiêu</button>
              <button onClick={() => setModal("history")}>
                <History />
                Lịch sử
              </button>
              <button onClick={() => setModal("import")}>
                <Upload />
                Nhập hoặc khôi phục
              </button>
              <button onClick={() => setModal("export")}>
                <Download />
                Xuất và sao lưu
              </button>
            </div>
            <p>
              QĐ 475 là cấu hình cơ sở cho khóa từ 2021. Kiểm tra văn bản sửa đổi và đề cương môn trước
              khi sử dụng. Mục tiêu, hạn mức tín chỉ, trọng số 20/30/50 và tiêu chí học bổng ban đầu là
              gợi ý có thể chỉnh.
            </p>
            <a href="https://daotao.ute.udn.vn/QDDT_4752021.pdf" target="_blank" rel="noreferrer">
              Quy định UTE-UDN · QĐ 475
            </a>
            <a href="https://daotao.ute.udn.vn/QCDTDH_20210318.pdf" target="_blank" rel="noreferrer">
              Thông tư 08 · Điều 9
            </a>
          </article>
        </div>
        <form
          className="card stack"
          onSubmit={(e) => {
            e.preventDefault()
            commit(
              {
                ...s,
                rules: {
                  ...r,
                  source: JSON.stringify(r) === JSON.stringify(ute) ? ute.source : "Cấu hình cá nhân",
                },
              },
              "Đã áp dụng quy chế",
            )
          }}
        >
          <h2>Quy chế tính điểm</h2>
          <div className="actions">
            <button type="button" onClick={() => set(ute)}>
              UTE-UDN
            </button>
            <button type="button" onClick={() => set(extended)}>
              Mẫu thang A+
            </button>
          </div>
          <small>{source}</small>
          <Field label="Tên trường">
            <input required value={r.school} onChange={(e) => set({ ...r, school: e.target.value })} />
          </Field>
          <Field label="Thay thế điểm">
            <select
              value={r.replace}
              onChange={(e) => set({ ...r, replace: e.target.value as typeof r.replace })}
            >
              <option value="ute">UTE · Trượt lấy lần cuối, cải thiện lấy cao nhất</option>
              <option value="best">Cao nhất</option>
              <option value="last">Lần cuối</option>
            </select>
          </Field>
          <div className="formgrid">
            {(
              [
                ["decimals", "Số lẻ tổng kết", 2],
                ["gpaDigits", "Số lẻ GPA", 3],
                ["pass", "Điểm qua môn", 10],
                ["passOnly", "Điểm đạt P", 10],
                ["floor", "Sàn mỗi đầu điểm", 10],
              ] as const
            ).map(([k, label, max]) => (
              <Num
                key={k}
                label={label}
                value={r[k]}
                max={max}
                step={max < 4 ? 1 : 0.01}
                on={(v) => set({ ...r, [k]: v })}
              />
            ))}
          </div>
          <h3>Điểm chữ · Ngưỡng giảm dần</h3>
          {r.bands.map((b, i) => {
            function change(p: Partial<typeof b>) {
              set({ ...r, bands: r.bands.map((v, j) => (j === i ? { ...v, ...p } : v)) })
            }
            return (
              <div className="row" key={i}>
                <Field label="Chữ">
                  <input
                    required
                    value={b.letter}
                    onChange={(e) => change({ letter: e.target.value })}
                  />
                </Field>
                <Num label="Từ điểm" value={b.min} on={(min) => change({ min })} />
                <Num label="Hệ 4" value={b.points} max={4} on={(points) => change({ points })} />
                <button
                  type="button"
                  className="icon"
                  aria-label="Xóa mức"
                  onClick={() => set({ ...r, bands: r.bands.filter((_, j) => j !== i) })}
                >
                  <Trash2 />
                </button>
              </div>
            )
          })}
          <button
            type="button"
            onClick={() => set({ ...r, bands: [{ letter: "A+", min: 9.5, points: 4 }, ...r.bands] })}
          >
            Thêm mức điểm
          </button>
          <details>
            <summary>Xếp loại học lực</summary>
            {r.ranks.map((b, i) => (
              <div className="row" key={i}>
                <Field label="Tên">
                  <input
                    value={b.name}
                    onChange={(e) =>
                      set({
                        ...r,
                        ranks: r.ranks.map((v, j) => (i === j ? { ...v, name: e.target.value } : v)),
                      })
                    }
                  />
                </Field>
                <Num
                  label="Từ GPA"
                  max={4}
                  value={b.min}
                  on={(min) =>
                    set({ ...r, ranks: r.ranks.map((v, j) => (i === j ? { ...v, min } : v)) })
                  }
                />
              </div>
            ))}
          </details>
          <button className="primary">Áp dụng quy chế</button>
        </form>
      </div>
    </>
  )
}
