import { execFileSync } from "node:child_process"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"

// Build a separate Git tree, without changing the checked-out branch or the user's index.
function git(args, options = {}) {
  return execFileSync("git", args, { encoding: "utf8", ...options }).trim()
}
const ref = "refs/heads/gh-pages"
const temp = mkdtempSync(join(tmpdir(), "gpa-pages-"))
try {
  const source = git(["rev-parse", "HEAD"])
  const context = {
    cwd: resolve("out"),
    env: {
      ...process.env,
      GIT_DIR: git(["rev-parse", "--absolute-git-dir"]),
      GIT_WORK_TREE: resolve("out"),
      GIT_INDEX_FILE: join(temp, "index"),
    },
  }
  git(["read-tree", "--empty"], context)
  git(["-c", "core.autocrlf=false", "add", "-f", "--", "."], context)
  const tree = git(["write-tree"], context)
  const paths = git(["ls-tree", "--name-only", "-r", tree]).split("\n")
  if (
    !paths.includes(".nojekyll") ||
    !paths.includes("index.html") ||
    paths.some(
      (path) =>
        !/^(?:assets\/[^/]+\.(?:js|css|woff2)|reader\/(?:pdf\.worker\.min\.mjs|worker\.min\.js|tesseract-core-lstm\.wasm\.js|vie\.traineddata\.gz)|brand\.webp|sw\.js|manifest\.webmanifest|index\.html|\.nojekyll)$/.test(
          path,
        ),
    )
  )
    throw Error("Kiểm tra lại danh sách tệp xuất bản.")
  if (process.argv.includes("--dry-run")) console.log(tree, paths.length, "tệp")
  else {
    const current = git(["ls-remote", "--heads", "origin", ref]).split(/\s/)[0]
    if (current) {
      git(["fetch", "--no-tags", "origin", ref])
      if (
        git(["rev-parse", "FETCH_HEAD"]) !== current ||
        !git(["show", current + ":index.html"]).includes("GPA Mastery")
      )
        throw Error("Nhánh gh-pages đã thay đổi hoặc không thuộc GPA Mastery.")
    }
    if (current && git(["rev-parse", current + "^{tree}"]) === tree)
      console.log("Bản trên gh-pages đã mới nhất.")
    else {
      const sha = git([
        "commit-tree",
        tree,
        "-p",
        current || source,
        "-m",
        "Publish GPA Mastery from " + source.slice(0, 12),
      ])
      git(["push", "origin", sha + ":" + ref], { stdio: ["ignore", "pipe", "inherit"] })
      console.log("Đã đẩy gh-pages", sha)
    }
  }
} finally {
  rmSync(temp, { force: true, recursive: true })
}
