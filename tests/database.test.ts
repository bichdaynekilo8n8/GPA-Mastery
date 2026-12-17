import { test } from "node:test"
import assert from "node:assert/strict"
import { DatabaseSync } from "node:sqlite"
import { readFileSync } from "node:fs"
import { initial } from "../lib/demo"
import { save, read } from "../lib/storage"
import { trusted, identity } from "../lib/server"
function db() {
  const mem = new DatabaseSync(":memory:")
  mem.exec(readFileSync("drizzle/0000_academic.sql", "utf8"))
  return {
    prepare(sql: string) {
      return {
        bind(...args: (string | number)[]) {
          return () => {
            const stmt = mem.prepare(sql)
            if (sql.startsWith("SELECT")) return { results: stmt.all(...args) }
            return { meta: stmt.run(...args) }
          }
        },
      }
    },
    batch(ops: (() => unknown)[]) {
      mem.exec("BEGIN")
      try {
        const result = ops.map((f) => f())
        mem.exec("COMMIT")
        return result
      } catch (e) {
        mem.exec("ROLLBACK")
        throw e
      }
    },
  } as unknown as D1Database
}
test("14 bảng, giao dịch theo chủ sở hữu và xung đột phiên bản", async () => {
  const d = db(),
    a = initial(true),
    b = initial(false)
  assert.equal(await save(d, "alice", a, 0), true)
  assert.equal((await read(d, "bob")).data, null)
  assert.equal(await save(d, "bob", b, 0), true)
  assert.equal(await save(d, "alice", b, 0), false)
  assert.deepEqual((await read(d, "alice")).data, a)
  assert.deepEqual((await read(d, "bob")).data, b)
  assert.equal(await save(d, "alice", b, 1), true)
  assert.equal((await read(d, "alice")).revision, 2)
  assert.deepEqual((await read(d, "alice")).data, b)
})
test("thiếu danh tính, sai nguồn và bảo vệ yêu cầu ghi", () => {
  const req = (origin: string) =>
    new Request("https://school.test/api/state", {
      method: "PUT",
      headers: { origin, "Content-Type": "application/json", "X-GPA": "1" },
    })
  assert.equal(identity(req("https://school.test")), null)
  assert.equal(trusted(req("https://example.org")), false)
  assert.equal(trusted(req("https://school.test")), true)
})
