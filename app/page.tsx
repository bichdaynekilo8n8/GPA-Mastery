"use client"
import { baseURL, staticPages } from "@/lib/platform"
import { lazy, Suspense, useEffect, useState } from "react"
import {
  LayoutDashboard,
  NotebookText,
  Calculator,
  ChartSpline,
  Target,
  RefreshCcw,
  GraduationCap,
  CalendarDays,
  Bot,
  Settings,
  Search,
  PanelLeft,
  Moon,
  Sun,
  Bell,
  ChevronDown,
  Menu,
  X,
  School,
} from "lucide-react"
import { Context, useApp, usePlanner } from "@/components/store"
import { Dashboard } from "@/components/Dashboard"
import { CalculatorPage, EditCourse, Transcript } from "@/components/Transcript"
import { Goals, Settings as Preferences, Terms } from "@/components/Settings"
import { Study, Graduation, Advisor } from "@/components/Planning"
import { Simulator, Strategy } from "@/components/Strategies"
import { Events, Modal, Subject, Empty } from "@/components/UI"
import { normal, termName } from "@/lib/model"
import { priorities, upcoming } from "@/lib/StudyPlanner"
import { summarize } from "@/lib/GPAEngine"
import { graduation } from "@/lib/GraduationPlanner"
import { simulate } from "@/lib/Simulator"
import { fmt } from "@/lib/GradingRules"
const Data = lazy(() => import("@/components/Data").then((m) => ({ default: m.Data })))
const icons = [
  LayoutDashboard,
  NotebookText,
  Calculator,
  ChartSpline,
  Target,
  RefreshCcw,
  GraduationCap,
  CalendarDays,
  Bot,
  Settings,
]
function SearchBox() {
  const { s, setModal, setEdit, go, titles } = useApp(),
    [q, set] = useState("")
  const matches = (str: string) => normal(str).includes(normal(q))
  return (
    <Modal title="Tìm nhanh" close={() => setModal("")}>
      <input
        autoFocus
        type="search"
        aria-label="Tìm môn học, công cụ"
        placeholder="Nhập tên, mã môn hoặc công cụ…"
        value={q}
        onChange={(e) => set(e.target.value)}
      />
      {titles.map(
        (v, i) =>
          matches(v) && (
            <button key={i} className="event" onClick={() => go(i)}>
              {v}
            </button>
          ),
      )}
      {q &&
        s.courses
          .filter((c) => matches(c.code + " " + c.name))
          .map((c) => (
            <button
              className="event"
              key={c.id}
              onClick={() => {
                setModal("")
                setEdit(c)
              }}
            >
              <Subject c={c} />
              <small>{termName(s.terms.find((t) => t.id === c.term)!)}</small>
            </button>
          ))}
    </Modal>
  )
}
function Shell() {
  const {
    s,
    snap,
    term,
    setModal,
    modal,
    edit,
    setEdit,
    commit,
    demo,
    open,
    sync,
    toast,
    page,
    go,
    titles,
    t,
    dark,
    toggle,
    menu,
    setMenu,
    collapsed,
    setCollapsed,
    undo,
    canUndo,
    canRedo,
    focus,
  } = useApp()
  const events = upcoming(s),
    base = summarize(s.courses, s.terms, s.rules),
    p = graduation(s, base),
    estimate = simulate(s.courses, s.terms, s.rules)
  const pct = Math.round(((s.program.total - p.left) * 100) / s.program.total)
  const avatar = s.name
    .split(/\s+/)
    .slice(-2)
    .map((v) => v[0])
    .join("")
    .toUpperCase()
  const links = (from: number, to: number) =>
    titles.slice(from, to).map((name, j) => {
      const i = j + from,
        Icon = icons[i]
      return (
        <button
          title={name}
          key={i}
          aria-current={page === i ? "page" : undefined}
          onClick={() => go(i)}
        >
          <Icon />
          <span>{name}</span>
          {i === 8 && <em aria-hidden="true">AI</em>}
        </button>
      )
    })
  const screen = [
    <Dashboard />,
    <Transcript />,
    <CalculatorPage key={term} />,
    <Simulator />,
    <Strategy />,
    <Strategy repeat />,
    <Graduation />,
    <Study />,
    <Advisor />,
    <Preferences />,
  ][page]
  return (
    <div className={"shell" + (menu ? " opened" : "") + (collapsed ? " collapsed" : "")}>
      {menu && <button className="scrim" onClick={() => setMenu(false)} aria-label="Đóng menu" />}
      <aside>
        <div className="brand">
          <button className="flat" onClick={() => go(0)} aria-label="GPA Mastery">
            <div className="mark">
              <img src={baseURL + "brand.webp"} alt="" />
            </div>
            <span>
              GPA <b>Mastery</b>
            </span>
          </button>
          <button className="icon mobile" aria-label="Đóng" onClick={() => setMenu(false)}>
            <X />
          </button>
        </div>
        <nav>
          <h4>{t("Học tập", "Academic")}</h4>
          {links(0, 3)}
          <h4>{t("Lập kế hoạch", "Planning")}</h4>
          {links(3, 8)}
          <h4>{t("Công cụ", "Tools")}</h4>
          {links(8, 10)}
        </nav>
        <div className="asidebottom">
          <button className="mountain" onClick={() => go(6)}>
            <span>{t("Tiến độ tốt nghiệp", "Graduation progress")}</span>
            <b>{pct}%</b>
            <svg viewBox="0 0 212 96" preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <linearGradient id="mount" x1="0" y1="0" x2=".1" y2="1">
                  <stop stopColor="#9073f1" />
                  <stop offset="1" stopColor="#594fdd" />
                </linearGradient>
                <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
                  <stop stopColor="#fff" />
                  <stop offset="1" stopColor="#f6edfd" />
                </linearGradient>
              </defs>
              <circle cx="153" cy="42" r="27" fill="url(#sky)" />
              <path
                d="M0 61L20 46 33 54 57 41 85 62 103 56 124 40 160 65 190 39 212 57V96H0Z"
                fill="#d4cbff"
              />
              <path d="M0 75L40 53 71 64 102 39 125 63 160 71 212 54V96H0" fill="#b7aafa" />
              <path d="M41 96L143 34 212 90V96" fill="url(#mount)" />
              <path d="M143 34L131 65 143 58 124 86 98 96H34Z" fill="#a697fc" />
              <path d="M143 34L116 51 128 49 131 54 138 49 145 53 148 48 158 47Z" fill="white" />
              <path d="M0 72Q38 57 98 83T212 68V96H0Z" fill="#8576ee" />
              <path d="M0 90Q62 71 110 88T212 79V96H0Z" fill="#6353da" />
              <path d="M143 35V7" stroke="#423da2" strokeWidth="1.8" />
              <path d="M144 7Q150 3 157 7T172 8L168 15 172 21Q164 23 157 19T144 20Z" fill="#6550e8" />
              <path
                d="M22 33q4-9 12-4 6-13 16-1 7-1 9 5M173 36q5-10 10-4 5-6 10 4"
                fill="white"
                opacity=".8"
              />
              <path
                d="M79 22q4-1 6 3 2-4 6-4M98 14q3 0 5 3 1-3 5-3"
                fill="none"
                stroke="#9886eb"
                strokeWidth="1.4"
              />
            </svg>
          </button>
          <button className="school flat" onClick={() => go(9)} title={s.rules.school}>
            <span className="sq tone0">
              <School />
            </span>
            <span>
              {s.rules.school}
              <small>{s.program.name}</small>
            </span>
          </button>
        </div>
      </aside>
      <div className="main">
        <header>
          <button
            className="icon desktop"
            aria-label="Thu gọn menu"
            onClick={() => setCollapsed(!collapsed)}
          >
            <PanelLeft />
          </button>
          <button className="icon mobile" aria-label="Menu" onClick={() => setMenu(true)}>
            <Menu />
          </button>
          <button className="search" onClick={() => setModal("search")} aria-label="Tìm kiếm">
            <Search />
            <span>{t("Tìm môn học, công cụ...", "Search courses, tools...")}</span>
            <kbd>Ctrl K</kbd>
          </button>
          <div className="spacer" />
          <button
            className="icon"
            onClick={toggle}
            aria-label={dark ? "Giao diện sáng" : "Giao diện tối"}
          >
            {dark ? <Sun /> : <Moon />}
          </button>
          <button className="icon bell" onClick={() => setModal("alert")} aria-label="Thông báo">
            <Bell />
            {(events.length > 0 || base.failed > 0) && <i />}
          </button>
          {demo && (
            <button className="link micro" onClick={() => setModal("profile")}>
              Hồ sơ mẫu
            </button>
          )}
          <button className="flat profile" onClick={() => setModal("profile")} aria-label="Hồ sơ">
            <span className="avatar">{avatar}</span>
            <span>
              {s.name}
              <small>{demo ? t("Dữ liệu mẫu", "Demo data") : sync}</small>
            </span>
            <ChevronDown size={16} />
          </button>
        </header>
        <main key={page + focus + String(demo)}>
          {sync === "Xung đột" && (
            <button className="notice warn" onClick={() => go(9)}>
              Có thay đổi trên máy khác. Chọn phiên bản trong Cài đặt.
            </button>
          )}
          {screen}
        </main>
      </div>
      {modal === "profile" && (
        <Modal title="Hồ sơ học tập" close={() => setModal("")}>
          <div className="stack">
            <p>
              {s.name} · {sync}
            </p>
            <button className="primary" onClick={() => open(!demo)}>
              {demo ? "Mở hồ sơ cá nhân" : "Xem dữ liệu mẫu"}
            </button>
            <small>Dữ liệu mẫu và dữ liệu cá nhân được lưu riêng.</small>
            {staticPages && (
              <small>
                Bản GitHub Pages chỉ lưu trên trình duyệt này. Hãy sao lưu JSON trước khi xóa dữ liệu
                hoặc chuyển máy.
              </small>
            )}
            <button onClick={() => go(9)}>Cài đặt và sao lưu</button>
          </div>
        </Modal>
      )}
      {modal === "alert" && (
        <Modal title="Nhắc nhở học tập" close={() => setModal("")}>
          <div className="stack">
            {(estimate.gpa ?? 0) < s.goals.cumulative && (
              <button className="notice warn" onClick={() => go(4)}>
                CPA dự báo {fmt(estimate.gpa)} dưới mục tiêu {fmt(s.goals.cumulative)}
              </button>
            )}
            {base.failed > 0 && <button onClick={() => go(5)}>Còn {base.failed} TC chưa đạt</button>}
            {priorities(s, Date.now()).map((x) => (
              <button className="notice" key={x.c.id} onClick={() => go(2, x.c.id)}>
                {x.c.name} ·{" "}
                {x.pass === null
                  ? "Nguy cơ trượt, kiểm tra sàn"
                  : x.need === null
                    ? "Không đạt mục tiêu trong giới hạn"
                    : "Cần " + x.need + " để đạt " + x.target.letter}
              </button>
            ))}
            <Events items={events} action={(e) => go(7, e.id)} />
          </div>
        </Modal>
      )}
      {modal === "search" && <SearchBox />}
      {modal === "goals" && <Goals />}
      {modal === "terms" && <Terms />}
      {modal === "history" && (
        <Modal title="Lịch sử trên thiết bị" close={() => setModal("")}>
          <div className="actions">
            <button disabled={!canUndo} onClick={() => undo()}>
              Hoàn tác
            </button>
            <button disabled={!canRedo} onClick={() => undo(true)}>
              Làm lại
            </button>
          </div>
          {snap?.log.map((v, i) => (
            <p key={i}>{v}</p>
          ))}
          {!snap?.log.length && <Empty>Chưa có thay đổi.</Empty>}
        </Modal>
      )}
      {(modal === "import" || modal === "export") && (
        <Suspense fallback={<div className="toast">Đang tải…</div>}>
          <Data />
        </Suspense>
      )}
      {edit && (
        <EditCourse
          original={edit}
          close={() => setEdit(null)}
          remove={
            s.courses.some((c) => c.id === edit.id)
              ? () => {
                  if (commit({ ...s, courses: s.courses.filter((c) => c.id !== edit.id) }, "Đã xóa môn"))
                    setEdit(null)
                }
              : undefined
          }
          save={(c) => {
            if (
              commit(
                {
                  ...s,
                  courses: s.courses.some((x) => x.id === c.id)
                    ? s.courses.map((x) => (x.id === c.id ? c : x))
                    : [...s.courses, c],
                },
                "Đã lưu " + c.code,
              )
            )
              setEdit(null)
          }}
        />
      )}
      {toast && !modal && !edit && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  )
}
export default function Home() {
  const store = usePlanner()
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if (e.key === "Escape") store.setMenu(false)
      if (store.modal || store.edit || !(e.ctrlKey || e.metaKey)) return
      if (e.key.toLowerCase() === "k") {
        e.preventDefault()
        store.setModal("search")
      }
      if (e.key.toLowerCase() === "z" && !(e.target as HTMLElement)?.matches("input,textarea,select")) {
        e.preventDefault()
        store.undo(e.shiftKey)
      }
    }
    window.addEventListener("keydown", fn)
    return () => window.removeEventListener("keydown", fn)
  })
  if (!store.snap || !store.term)
    return (
      <div className="loading">
        <img src={baseURL + "brand.webp"} alt="GPA Mastery" />
        GPA Mastery
      </div>
    )
  return (
    <Context.Provider value={store}>
      <Shell />
    </Context.Provider>
  )
}
