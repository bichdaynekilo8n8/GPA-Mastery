import { useState } from "react"
import {
  Area,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Line,
  ComposedChart,
} from "recharts"
import {
  GraduationCap,
  ChartNoAxesCombined,
  BookOpen,
  Target,
  TrendingUp,
  TrendingDown,
  Pencil,
  Plus,
} from "lucide-react"
import { grade, scope, summarize } from "@/lib/GPAEngine"
import { delta, fmt, rank, round } from "@/lib/GradingRules"
import { ordered, blank } from "@/lib/model"
import { simulate } from "@/lib/Simulator"
import { priorities, upcoming } from "@/lib/StudyPlanner"
import { graduation } from "@/lib/GraduationPlanner"
import { useApp } from "./store"
import { Badge, Bar, Events, Subject, color, Empty, Picker } from "./UI"
export function Dashboard() {
  const { s, term, go, setModal, setEdit, t } = useApp()
  const [scale, setScale] = useState(4),
    [hover, setHover] = useState(""),
    [display, setDisplay] = useState("all"),
    [visible, setVisible] = useState([true, true])
  const r = s.rules,
    ts = ordered(s.terms),
    id = ts.findIndex((t) => t.id === term)
  const pool = scope(s.courses, ts, term),
    courses = pool.filter((c) => c.term === term)
  const base = summarize(pool, ts, r),
    sem = summarize(courses, ts, r)
  const graph = ts
    .slice(0, id + 1)
    .map((v, i) => {
      const a = summarize(
          pool.filter((c) => c.term === v.id),
          ts,
          r,
        ),
        b = summarize(scope(pool, ts, v.id), ts, r)
      return {
        name: t("HK", "T") + v.n + " ’" + String(v.year).slice(-2),
        i,
        semester: scale === 4 ? a.gpa : a.ten,
        cpa: scale === 4 ? b.gpa : b.ten,
        grade: a.gpa,
        full: "HK" + v.n + " · " + v.year + "–" + (v.year + 1),
      }
    })
    .slice(-8)
  const previous = graph.at(-2)?.grade
  const change = previous != null && sem.gpa !== null ? round(sem.gpa - previous) : null
  const rows = display === "all" ? base.rows : sem.rows
  const distribution = r.bands
    .map((b) => ({ label: b.letter, n: rows.filter((e) => e.letter === b.letter).length }))
    .filter((x) => x.n)
  let offset = 0
  const estimate = simulate(pool, ts, r),
    plan = graduation(s, base),
    goal = s.goals.cumulative
  const groups = [...new Set(base.rows.map((e) => e.c.group))]
  const priority = priorities({ ...s, courses: pool }, Date.now())
  return (
    <>
      <div className="title">
        <h1>{t("Tổng quan học tập", "Academic overview")}</h1>
        <div className="actions">
          <Picker />
          <button className="primary" onClick={() => setEdit(blank(term))}>
            <Plus />
            {t("Thêm môn", "Add course")}
          </button>
        </div>
      </div>
      <div className="metrics">
        <article className="metric feature">
          <svg className="waves" viewBox="0 0 270 145" preserveAspectRatio="none" aria-hidden="true">
            {Array.from({ length: 24 }, (_, i) => (
              <path
                key={i}
                d={`M 0 ${145 + i * 3} C 100 ${80 + i * 4}, 172 ${178 - i * 1.5}, 283 ${25 + i * 5}`}
                stroke="white"
                fill="none"
                opacity={0.08 + i * 0.004}
                strokeWidth=".85"
              />
            ))}
          </svg>
          <div className="row">
            <span className="sq">
              <GraduationCap />
            </span>
            {t("GPA tích lũy", "Cumulative GPA")}
          </div>
          <div className="number">
            {fmt(base.gpa, r.gpaDigits)} <span>/ 4.00</span>
          </div>
          <div className="foot">
            <b>{rank(base.gpa, r)}</b>
            <span>{fmt(base.ten)} / 10</span>
          </div>
        </article>
        <article className="metric">
          <div className="row">
            <span className="sq tone2">
              <ChartNoAxesCombined />
            </span>
            {t("GPA học kỳ", "Semester GPA")}
          </div>
          <div className="number">
            {fmt(sem.gpa, r.gpaDigits)} <span>/ 4.00</span>
          </div>
          <div className="foot">
            {change !== null ? (
              <>
                <strong className={change >= 0 ? "good" : "bad"}>
                  {change >= 0 ? <TrendingUp /> : <TrendingDown />}
                  {delta(change)}
                </strong>
                {t("so với kỳ trước", "vs last term")}
              </>
            ) : (
              rank(sem.gpa, r)
            )}
          </div>
        </article>
        <article className="metric">
          <div className="row">
            <span className="sq tone1">
              <BookOpen />
            </span>
            {t("Tín chỉ tích lũy", "Earned credits")}
          </div>
          <div className="number">
            {base.passed}{" "}
            <span>
              / {s.program.total} {t("TC", "cr")}
            </span>
          </div>
          <div className="foot">
            <Bar percent={(100 * base.passed) / s.program.total} />
            <strong className="good">{Math.round((100 * base.passed) / s.program.total)}%</strong>
          </div>
        </article>
        <article className="metric">
          <div className="row">
            <span className="sq tone3">
              <Target />
            </span>
            {t("Mục tiêu GPA", "Target GPA")}
            <button className="icon tiny" aria-label="Sửa mục tiêu" onClick={() => setModal("goals")}>
              <Pencil />
            </button>
          </div>
          <div className="number">
            {fmt(goal)} <span>/ 4.00</span>
          </div>
          <div className="foot">
            {base.gpa == null ? (
              "Chưa có điểm"
            ) : base.gpa >= goal ? (
              <strong className="good">{t("Đã đạt mục tiêu", "Goal achieved")}</strong>
            ) : (
              <>
                {t("Còn thiếu", "Gap")}{" "}
                <strong className="orange">
                  {fmt(goal - base.gpa)} {t("điểm", "points")}
                </strong>
              </>
            )}
          </div>
        </article>
      </div>
      <div className="dash">
        <article className="card linecard">
          <div className="head">
            <h2>{t("Xu hướng GPA", "GPA trend")}</h2>
            <select
              className="smallselect"
              aria-label="Thang điểm"
              value={scale}
              onChange={(e) => setScale(+e.target.value)}
            >
              <option value={4}>{t("Hệ 4", "4-point")}</option>
              <option value={10}>{t("Hệ 10", "10-point")}</option>
            </select>
          </div>
          <div className="legend">
            {[t("GPA học kỳ", "Semester GPA"), t("GPA tích lũy", "Cumulative GPA")].map((v, i) => (
              <button
                key={i}
                aria-pressed={visible[i]}
                className={!visible[i] ? "off" : ""}
                onClick={() => setVisible(visible.map((x, j) => (j === i ? !x : x)))}
              >
                <i className={i ? "mint" : ""} />
                {v}
              </button>
            ))}
          </div>
          <div className="chart">
            {base.gpa === null ? (
              <Empty>{t("Nhập điểm học phần để xem biểu đồ.", "Add grades to see the chart.")}</Empty>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={graph} margin={{ top: 16, left: -16, right: 24, bottom: 2 }}>
                  <defs>
                    <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#7565ff" stopOpacity=".24" />
                      <stop offset="100%" stopColor="#7565ff" stopOpacity=".01" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="4 4" />
                  <XAxis
                    dataKey="name"
                    stroke="var(--muted)"
                    axisLine={false}
                    tickLine={false}
                    dy={9}
                    interval="preserveStartEnd"
                    minTickGap={6}
                    padding={{ left: 12, right: 5 }}
                    fontSize={12}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(x: number) => x.toFixed(1)}
                    width={54}
                    tickMargin={9}
                    domain={[
                      (v: number) => Math.max(0, Math.min(scale === 4 ? 2.5 : 5, Math.floor(v * 2) / 2)),
                      scale,
                    ]}
                    tickCount={scale === 4 ? 4 : 6}
                    stroke="var(--muted)"
                    fontSize={12}
                  />
                  <Tooltip
                    content={({ active, payload }) =>
                      active && payload?.length ? (
                        <div className="tip">
                          <b>{payload[0].payload.full}</b>
                          {payload.map((p) => (
                            <div key={p.name} style={{ color: p.color }}>
                              {p.name} · {fmt(Number(p.value))}
                            </div>
                          ))}
                        </div>
                      ) : null
                    }
                  />
                  <Area
                    hide={!visible[0]}
                    dataKey="semester"
                    name="GPA"
                    stroke="#6758f2"
                    fillOpacity={1}
                    strokeWidth={3}
                    type="monotone"
                    fill="url(#area)"
                    dot={{ r: 4.5, fill: "var(--panel)", strokeWidth: 2.6 }}
                    activeDot={{ r: 6 }}
                    isAnimationActive={false}
                  />
                  <Line
                    hide={!visible[1]}
                    type="monotone"
                    dataKey="cpa"
                    name="CPA"
                    stroke="#18bba0"
                    strokeDasharray="6 4"
                    strokeWidth={2.5}
                    dot={{ fill: "var(--panel)", strokeWidth: 2, r: 3.5 }}
                    isAnimationActive={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </article>
        <article className="card dist">
          <div className="head">
            <h2>{t("Phân bố điểm chữ", "Grade distribution")}</h2>
            <select
              className="smallselect"
              aria-label="Phạm vi điểm"
              value={display}
              onChange={(e) => {
                setDisplay(e.target.value)
                setHover("")
              }}
            >
              <option value="all">{t("Tất cả", "All")}</option>
              <option value="term">{t("Kỳ này", "Term")}</option>
            </select>
          </div>
          {rows.length ? (
            <div className="piebox">
              <div className="pie">
                <svg viewBox="0 0 180 180" aria-label="Tỉ lệ điểm chữ">
                  {distribution.map((d) => {
                    const pct = (100 * d.n) / rows.length,
                      start = offset
                    offset += pct
                    return (
                      <circle
                        key={d.label}
                        cx={90}
                        cy={90}
                        r={72}
                        pathLength={100}
                        strokeDasharray={
                          Math.max(0.05, pct - (pct === 100 ? 0 : Math.min(0.65, pct / 4))) + " 100"
                        }
                        strokeDashoffset={-start}
                        transform="rotate(-90 90 90)"
                        stroke={color(d.label)}
                        strokeWidth={hover === d.label ? 31 : 25}
                        fill="transparent"
                        pointerEvents="stroke"
                        onMouseEnter={() => setHover(d.label)}
                        onMouseLeave={() => setHover("")}
                        onClick={() => go(1, "#" + d.label + (display === "term" ? "!" : ""))}
                      />
                    )
                  })}
                </svg>
                <div>
                  <b>{hover ? distribution.find((d) => d.label === hover)?.n : rows.length}</b>
                  <small>{hover ? "Điểm " + hover : t("Học phần", "Courses")}</small>
                </div>
              </div>
              <div className="pielegend">
                {distribution.map((d) => (
                  <button
                    key={d.label}
                    onMouseEnter={() => setHover(d.label)}
                    onMouseLeave={() => setHover("")}
                    onFocus={() => setHover(d.label)}
                    onBlur={() => setHover("")}
                    onClick={() => go(1, "#" + d.label + (display === "term" ? "!" : ""))}
                  >
                    <i style={{ background: color(d.label) }} />
                    <b>{d.label}</b>
                    <span>{d.n}</span>
                    <small>{Math.round((100 * d.n) / rows.length)}%</small>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <Empty>Chưa có điểm</Empty>
          )}
        </article>
        <article className="card tablecard">
          <div className="head">
            <h2>
              {t("Học phần học kỳ này", "This semester")} <span className="count">{courses.length}</span>
            </h2>
            <button className="link" onClick={() => go(1, "@")}>
              {t("Xem tất cả", "View all")}
            </button>
          </div>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>{t("Học phần", "Course")}</th>
                  <th>{t("Tín chỉ", "Credits")}</th>
                  <th>{t("Điểm hệ 10", "Score")}</th>
                  <th>{t("Điểm chữ", "Grade")}</th>
                </tr>
              </thead>
              <tbody>
                {courses.slice(0, 6).map((c) => {
                  const g = grade(c, r)
                  return (
                    <tr key={c.id} onClick={() => setEdit(c)}>
                      <td>
                        <button className="flat">
                          <Subject c={c} />
                        </button>
                      </td>
                      <td>{c.credits}</td>
                      <td>{fmt(g.ten, 1)}</td>
                      <td>
                        {g.letter === "X" ? (
                          <span className="tag purple">{t("Đang học", "In progress")}</span>
                        ) : (
                          <Badge value={g.letter} />
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {!courses.length && <Empty>Chọn Thêm môn để bắt đầu.</Empty>}
        </article>
        <article className="card">
          <div className="head">
            <h2>{t("Lịch sắp tới", "Upcoming")}</h2>
            <button className="link" onClick={() => go(7)}>
              {t("Xem lịch", "Calendar")}
            </button>
          </div>
          <Events items={upcoming(s).slice(0, 5)} action={(e) => go(7, e.id)} />
        </article>
        <article className="card">
          <div className="head">
            <h2>Hiệu suất học tập</h2>
            <button className="link" onClick={() => go(3)}>
              Dự báo {fmt(estimate.gpa)}
            </button>
          </div>
          <p>
            CPA hiện tại {fmt(base.gpa)} · Dự báo {delta((estimate.gpa ?? 0) - (base.gpa ?? 0))} ·{" "}
            {base.failed} TC trượt · Còn {plan.left} TC
          </p>
          {groups
            .map((g) => ({
              name: g,
              avg: summarize(
                pool.filter((c) => c.group === g),
                ts,
                r,
              ).gpa,
            }))
            .sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0))
            .map((g, i) => (
              <div className="strip" key={g.name}>
                <span>
                  {g.name}
                  {groups.length > 1 &&
                    (i === 0 ? " · Mạnh nhất" : i === groups.length - 1 ? " · Cần chú ý" : "")}
                </span>
                <Bar percent={(g.avg ?? 0) * 25} />
                <b>{fmt(g.avg)}</b>
              </div>
            ))}
          <h3>Bản đồ điểm</h3>
          <div className="heat">
            {base.rows.map((e) => (
              <button
                key={e.c.id}
                style={{ background: color(e.letter) }}
                title={e.c.name + " · " + e.ten}
                onClick={() => setEdit(e.c)}
              >
                {e.letter}
              </button>
            ))}
          </div>
        </article>
        <article className="card">
          <div className="head">
            <h2>Môn ưu tiên</h2>
            <button className="link" onClick={() => go(4)}>
              Tối ưu
            </button>
          </div>
          {priority.map((x) => (
            <button className="event" key={x.c.id} onClick={() => go(2, x.c.id)}>
              <Subject c={x.c} />
              <b className="tag purple">{x.hours} giờ</b>
            </button>
          ))}
          {!priority.length && <Empty>Chưa có môn chờ điểm.</Empty>}
        </article>
      </div>
    </>
  )
}
