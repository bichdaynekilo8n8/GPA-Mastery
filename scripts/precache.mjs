import { createHash } from "node:crypto"
import { readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"

const dir = "out"
const files = readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) => join(f.parentPath, f.name).split(/[\\/]/).slice(1).join("/"))
  .sort()
const hash = createHash("sha256")
for (const f of files) hash.update(f).update(readFileSync(join(dir, f)))
const assets = ["./", ...files.filter((f) => f !== "sw.js")]
const config = { version: hash.digest("hex").slice(0, 20), assets }
writeFileSync(
  join(dir, "sw.js"),
  "self.preloadConfig = " + JSON.stringify(config) + ";\n" + readFileSync("public/sw.js", "utf8"),
)
writeFileSync(join(dir, ".nojekyll"), "")
