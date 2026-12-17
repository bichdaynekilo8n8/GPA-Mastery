import { staticPages, storageKey } from "./platform"
import { initial } from "./demo"
import { state, type State } from "./model"
export type Snapshot = { data: State; revision: number; dirty: boolean; log: string[] }
type Remote = { user: string; revision: number; data: State | null; advisor: boolean; qldt: boolean }
export const headers = { "Content-Type": "application/json", "X-GPA": "1" }
export async function remote(): Promise<Remote | null> {
  if (staticPages) return null
  const response = await fetch("/api/state", { cache: "no-store", signal: AbortSignal.timeout(8000) })
  if (response.status === 401) return null
  if (!response.ok) throw Error("Không thể đọc máy chủ")
  const r = (await response.json()) as Remote
  if (r.data) state.parse(r.data)
  return r
}
// Reuse the connection opened when the profile was read. Opening IndexedDB
// again on every save can leave a pending open request behind during navigation.
let connection: IDBDatabase | undefined
let opening: Promise<IDBDatabase> | undefined
function connect(): Promise<IDBDatabase> {
  opening ??= new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(storageKey("mastery"), 1)
    req.onupgradeneeded = () => req.result.createObjectStore("profiles")
    req.onerror = () => reject(req.error)
    req.onsuccess = () => {
      const db = req.result
      connection = db
      const release = () => {
        if (connection === db) connection = undefined
        db.close()
      }
      db.onversionchange = release
      db.onclose = release
      resolve(db)
    }
  }).finally(() => {
    opening = undefined
  })
  return opening
}
export async function cache(key: string, value?: Snapshot): Promise<Snapshot | undefined> {
  const db = connection ?? (await connect())
  return new Promise((resolve, reject) => {
    const t = db.transaction(
      "profiles",
      value ? "readwrite" : "readonly",
      value ? { durability: "strict" } : undefined,
    )
    const store = t.objectStore("profiles")
    const op = value ? store.put(value, key) : store.get(key)
    t.oncomplete = () => resolve(value ?? op.result)
    t.onabort = () => reject(t.error ?? new Error("Không lưu được hồ sơ."))
    // Submit the entire write before handing control back to the UI.
    if (value) t.commit?.()
  })
}
export function fresh(demo: boolean): Snapshot {
  return { data: initial(demo), dirty: false, revision: 0, log: [] }
}
export async function push(snap: Snapshot, owner: string) {
  if (staticPages) throw Error("Hồ sơ đang được lưu trên thiết bị.")
  const res = await fetch("/api/state", {
    method: "PUT",
    headers,
    body: JSON.stringify({ owner, revision: snap.revision, data: snap.data }),
  })
  if (res.status === 409) return "conflict"
  if (!res.ok) throw Error(res.status === 413 ? "Vượt giới hạn đồng bộ" : "Chưa thể đồng bộ")
  return "ok"
}
