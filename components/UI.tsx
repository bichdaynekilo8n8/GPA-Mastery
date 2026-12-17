import { useRef, useEffect, type ReactNode } from "react"
import {
  X,
  CodeXml,
  BrainCircuit,
  Network,
  Database,
  BookOpen,
  Terminal,
  Globe,
  Layers,
  CalendarDays,
  ChevronDown,
  CalendarClock,
} from "lucide-react"
import { ordered, termName, type Course, type Schedule } from "@/lib/model"
import { useApp } from "./store"
import { days } from "@/lib/StudyPlanner"
export const colors = [
  "#6356ed",
  "#1abda4",
  "#ffb34a",
  "#5592fc",
  "#f47187",
  "#b285f8",
  "#24acde",
  "#f38246",
  "#eb5e69",
]
export const color = (letter: string) =>
  ({
    A: "#6555ed",
    B: "#24bca5",
    C: "#ffb544",
    D: "#5798ff",
    F: "#eb657a",
    "A+": "#4939ce",
    "B+": "#13a8bc",
    "C+": "#ed8748",
    "D+": "#92abff",
  })[letter] ?? "#8e9bae"
export function Modal({
  title,
  children,
  close,
  wide = false,
}: {
  title: string
  children: ReactNode
  close: () => void
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const { toast } = useApp()
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      className={wide ? "wide" : ""}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
      aria-label={title}
    >
      <section>
        <div className="head">
          <h2>{title}</h2>
          <button className="icon" aria-label="Đóng" onClick={close}>
            <X />
          </button>
        </div>
        {toast && (
          <div className="notice warn" role="status">
            {toast}
          </div>
        )}
        {children}
      </section>
    </dialog>
  )
}
export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      {label}
      {children}
    </label>
  )
}
export function Num({
  label,
  value,
  on,
  min = 0,
  max = 10,
  step = 0.01,
  optional = false,
}: {
  label: string
  value: number | null
  on: (v: number) => void
  min?: number
  max?: number
  step?: number
  optional?: boolean
}) {
  return (
    <Field label={label}>
      <input
        type="number"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        required={!optional}
        value={value ?? ""}
        onChange={(e) =>
          on(e.target.value === "" ? (null as unknown as number) : Number(e.target.value))
        }
      />
    </Field>
  )
}
export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>
}
export function Picker() {
  const { s, term, setTerm, t } = useApp()
  return (
    <div className="picker">
      <CalendarDays size={17} />
      <select aria-label="Học kỳ" value={term} onChange={(e) => setTerm(e.target.value)}>
        {ordered(s.terms)
          .reverse()
          .map((v) => (
            <option key={v.id} value={v.id}>
              {t(termName(v), termName(v).replace("Học kỳ", "Term"))}
            </option>
          ))}
      </select>
      <ChevronDown size={16} />
    </div>
  )
}
export function Subject({ c }: { c: Course }) {
  const pos = c.name.includes("Web")
    ? 0
    : c.name.includes("nhân tạo")
      ? 1
      : c.name.includes("Mạng")
        ? 2
        : c.name.includes("dữ liệu")
          ? 3
          : [...c.code].reduce((a, b) => a + b.charCodeAt(0), 0) % 8
  const Icon = [CodeXml, BrainCircuit, Network, Database, BookOpen, Terminal, Globe, Layers][pos]
  return (
    <span className="subject">
      <span className={"sq tone" + pos}>
        <Icon size={19} />
      </span>
      <span>
        {c.name}
        <small>{c.code}</small>
      </span>
    </span>
  )
}
export function Badge({ value }: { value: string }) {
  return (
    <span className="badge" style={{ color: color(value), background: color(value) + "19" }}>
      {value}
    </span>
  )
}
export function Bar({ percent }: { percent: number }) {
  return (
    <div className="bar">
      <div style={{ width: Math.max(0, Math.min(100, percent)) + "%" }} />
    </div>
  )
}
export function Events({ items, action }: { items: Schedule[]; action: (v: Schedule) => void }) {
  return items.length ? (
    <div>
      {items.map((e) => {
        const d = new Date(e.when),
          diff = days(e, Date.now()),
          late = +d < Date.now()
        return (
          <button key={e.id} className="event" onClick={() => action(e)}>
            <span className={"date tone" + { Thi: 0, "Lịch học": 2, Deadline: 3, "Ôn tập": 1 }[e.type]}>
              <b>{("0" + d.getDate()).slice(-2)}</b>Thg {d.getMonth() + 1}
            </span>
            <span className="grow">
              {e.title}
              <small>
                {e.type} · {e.when.slice(11, 16)}
                {e.note ? " · " + e.note : ""}
              </small>
            </span>
            <span className={"tag " + (late ? "red" : diff < 3 ? "orange" : "")}>
              {e.done ? "Xong" : late ? "Quá hạn" : diff + " ngày"}
            </span>
          </button>
        )
      })}
    </div>
  ) : (
    <Empty>
      <CalendarClock /> Chưa có lịch
    </Empty>
  )
}
