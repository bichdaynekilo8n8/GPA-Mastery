"use client"
import { baseURL, staticPages, storageKey } from "@/lib/platform"
import { createContext, useContext, useState, useEffect, useRef } from "react"
import { fresh, cache, push, remote, type Snapshot } from "@/lib/Sync"
import { type Course, type State, state, ordered } from "@/lib/model"
export const pages = [
  "Tổng quan",
  "Bảng điểm",
  "Tính điểm",
  "Mô phỏng GPA",
  "Tối ưu GPA",
  "Học cải thiện",
  "Lộ trình tốt nghiệp",
  "Kế hoạch học tập",
  "AI Advisor",
  "Cài đặt",
]
const en = [
  "Overview",
  "Transcript",
  "Grade calculator",
  "GPA simulator",
  "GPA optimizer",
  "Retakes",
  "Graduation",
  "Study planner",
  "AI Advisor",
  "Settings",
]
type Modal = "search" | "profile" | "alert" | "import" | "export" | "goals" | "terms" | "history" | ""
export function usePlanner() {
  const [snap, setSnap] = useState<Snapshot>(),
    [demo, setDemo] = useState(true),
    [key, setKey] = useState(""),
    [features, setFeatures] = useState({ qldt: false, advisor: false }),
    [sync, setSync] = useState(""),
    [dark, setDark] = useState(false),
    [english, setEnglish] = useState(false)
  const [page, setPage] = useState(0),
    [term, setTerm] = useState(""),
    [modal, setModal] = useState<Modal>(""),
    [edit, setEdit] = useState<Course | null>(null),
    [focus, setFocus] = useState(""),
    [toast, setToast] = useState(""),
    [menu, setMenu] = useState(false),
    [collapsed, setCollapsed] = useState(false)
  const back = useRef<State[]>([]),
    forward = useRef<State[]>([]),
    current = useRef<Snapshot | undefined>(undefined),
    owner = useRef(""),
    busy = useRef(false),
    timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const notify = (t: string) => {
    setToast(t)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setToast(""), 3800)
  }
  function show(s: Snapshot, k: string, reset = false) {
    current.current = s
    setSnap(s)
    setKey(k)
    if (reset || !s.data.terms.some((t) => t.id === term)) setTerm(ordered(s.data.terms).at(-1)!.id)
    if (reset) {
      back.current = []
      forward.current = []
      setEdit(null)
      setModal("")
      setPage(0)
      setFocus("")
    }
  }
  async function open(isDemo: boolean) {
    let k = isDemo ? "demo" : "local"
    let cloud = null,
      offline = false
    if (!isDemo) {
      try {
        cloud = await remote()
      } catch {
        offline = true
      }
      if (cloud) {
        k = "user:" + cloud.user
        if (localStorage[storageKey("last")] && localStorage[storageKey("last")] !== k) {
          delete localStorage[storageKey("last")]
          delete localStorage[storageKey("trusted")]
        }
        if (localStorage[storageKey("trusted")] === "yes") localStorage[storageKey("last")] = k
      } else if (
        offline &&
        localStorage[storageKey("last")] &&
        localStorage[storageKey("trusted")] === "yes"
      )
        k = localStorage[storageKey("last")]
      else if (offline && localStorage[storageKey("masteryAccount")] !== "local") {
        notify("Cần mạng để xác nhận tài khoản trên thiết bị này.")
        return
      }
      if (!offline && !cloud && localStorage[storageKey("masteryAccount")] === "online") {
        notify("Cần đăng nhập để tải hồ sơ.")
        return
      }
      if (!offline) localStorage[storageKey("masteryAccount")] = cloud ? "online" : "local"
    }
    let local: Snapshot | undefined
    try {
      local = await cache(k)
      if (local) state.parse(local.data)
    } catch {
      notify("Lỗi bộ nhớ trình duyệt. Hãy sao lưu JSON.")
      if (local || (current.current && !cloud)) return
    }
    const conflict = cloud && local?.dirty && local.revision !== cloud.revision
    if (cloud && !local?.dirty && cloud.data) {
      local = { revision: cloud.revision, dirty: false, data: cloud.data, log: local?.log ?? [] }
      await cache(k, local).catch(() => notify("Không thể lưu ngoại tuyến"))
    }
    owner.current = k.startsWith("user:") ? k.slice(5) : ""
    setFeatures({ qldt: cloud?.qldt ?? false, advisor: cloud?.advisor ?? false })
    setSync(
      conflict
        ? "Xung đột"
        : isDemo
          ? "Dữ liệu mẫu"
          : cloud
            ? "Đã kết nối"
            : offline
              ? "Ngoại tuyến"
              : "Trên thiết bị",
    )
    setDemo(isDemo)
    localStorage[storageKey("profile")] = isDemo ? "demo" : "personal"
    show(local ?? fresh(isDemo), k, true)
  }
  useEffect(() => {
    setDark(localStorage[storageKey("theme")] === "dark")
    setEnglish(localStorage[storageKey("lang")] === "en")
    const load = () =>
      open(localStorage[storageKey("profile")] !== "personal").then(() => {
        if (!current.current)
          void open(true).then(() => {
            if (!current.current) {
              show(fresh(true), "demo", true)
              notify("Không đọc được hồ sơ mẫu đã lưu.")
            }
          })
      })
    void load()
    if ("serviceWorker" in navigator && import.meta.env.PROD) {
      navigator.serviceWorker
        .register(baseURL + "sw.js", { scope: baseURL, updateViaCache: "none" })
        .then(() => navigator.serviceWorker.ready)
        .then((w) =>
          staticPages
            ? undefined
            : w.active?.postMessage({
                preload: [
                  "/",
                  "/brand.webp",
                  "/manifest.webmanifest",
                  ...performance
                    .getEntriesByType("resource")
                    .map((r) => new URL(r.name).pathname)
                    .filter((p) => /\.(js|css|woff2)$/.test(p)),
                ],
              }),
        )
        .catch(() => notify("Chưa kích hoạt được bộ nhớ PWA"))
    }
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light"
    document.documentElement.lang = english ? "en" : "vi"
  }, [dark, english])
  async function synchronize(force = false) {
    if (busy.current || !key.startsWith("user:") || !current.current || (sync === "Xung đột" && !force))
      return
    busy.current = true
    try {
      const local = current.current,
        cloud = await remote()
      if (owner.current !== key.slice(5)) return
      if (!cloud || "user:" + cloud.user !== key) {
        setSync("Cần xác thực")
        return
      }
      owner.current = cloud.user
      if (!local.dirty) {
        if (cloud.revision > local.revision && cloud.data && current.current === local) {
          const n = { ...local, data: cloud.data, revision: cloud.revision }
          show(n, key, true)
          await cache(key, n)
        }
        setSync("Đã đồng bộ")
        return
      }
      if (!force && cloud.revision !== local.revision) {
        setSync("Xung đột")
        return
      }
      const resp = await push({ ...local, revision: cloud.revision }, owner.current)
      if (owner.current !== key.slice(5)) return
      if (resp === "conflict") {
        setSync("Xung đột")
        return
      }
      if (
        !current.current ||
        localStorage[storageKey("profile")] === "demo" ||
        "user:" + owner.current !== key
      )
        return
      const newer = current.current !== local
      const n = { ...current.current, dirty: newer, revision: cloud.revision + 1 }
      current.current = n
      setSnap(n)
      await cache(key, n)
      setSync(newer ? "Đang chờ" : "Đã đồng bộ")
    } catch (e) {
      setSync(e instanceof Error && e.message.startsWith("Vượt") ? e.message : "Ngoại tuyến")
    } finally {
      busy.current = false
    }
  }
  useEffect(() => {
    if (!snap || !key.startsWith("user:")) return
    const tick = () => void synchronize()
    const id = setTimeout(tick, 850),
      poll = setInterval(tick, 45000)
    window.addEventListener("online", tick)
    return () => {
      clearTimeout(id)
      clearInterval(poll)
      window.removeEventListener("online", tick)
    }
  }, [key, snap, sync === "Xung đột"])
  function commit(data: State, label: string, history = true) {
    const parsed = state.safeParse(data)
    if (!parsed.success) {
      const i = parsed.error.issues[0]
      notify("Kiểm tra " + i.path.join(".") + " · " + i.message)
      return false
    }
    const old = current.current!
    if (history) {
      back.current = [...back.current.slice(-24), old.data]
      forward.current = []
    }
    const n = {
      ...old,
      data: parsed.data,
      dirty: !demo,
      log: [new Date().toLocaleString("vi-VN") + " · " + label, ...old.log].slice(0, 60),
    }
    void cache(key, n)
      .then(() => {
        if (current.current === n) notify(label)
      })
      .catch(() => notify("Chưa lưu được vào bộ nhớ. Xuất bản sao JSON ngay."))
    show(n, key)
    return true
  }
  function undo(redo = false) {
    const from = redo ? forward : back,
      to = redo ? back : forward
    const a = from.current.pop()
    if (a) {
      to.current.push(current.current!.data)
      commit(a, redo ? "Đã làm lại" : "Đã hoàn tác", false)
    }
  }
  function go(i: number, f = "") {
    setPage(i)
    setFocus(f)
    setModal("")
    setMenu(false)
    window.scrollTo(0, 0)
  }
  function toggle() {
    localStorage[storageKey("theme")] = dark ? "light" : "dark"
    setDark(!dark)
  }
  function language() {
    localStorage[storageKey("lang")] = english ? "vi" : "en"
    setEnglish(!english)
  }
  function t(vi: string, alt: string) {
    return english ? alt : vi
  }
  async function resolveCloud() {
    const a = await remote().catch(() => null)
    if (a && "user:" + a.user === key && a.data) {
      const n = { ...fresh(false), data: a.data, revision: a.revision }
      show(n, key, true)
      await cache(key, n)
      setSync("Đã đồng bộ")
    } else notify("Chưa thể đọc bản trên máy chủ")
  }
  return {
    snap,
    s: snap?.data as State,
    term,
    setTerm,
    page,
    go,
    demo,
    open,
    modal,
    setModal,
    edit,
    setEdit,
    focus,
    toast,
    notify,
    menu,
    setMenu,
    collapsed,
    setCollapsed,
    dark,
    toggle,
    english,
    language,
    t,
    titles: english ? en : pages,
    commit,
    undo,
    canUndo: !!back.current.length,
    canRedo: !!forward.current.length,
    features,
    sync,
    synchronize,
    resolveCloud,
    cloud: key.startsWith("user:"),
  }
}
export type Store = ReturnType<typeof usePlanner>
export const Context = createContext<Store | null>(null)
export const useApp = () => useContext(Context)!
