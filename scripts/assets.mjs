import { copyFileSync, mkdirSync } from "node:fs"
mkdirSync("public/reader", { recursive: true })
for (const name of [
  "tesseract.js/dist/worker.min.js",
  "tesseract.js-core/tesseract-core-lstm.wasm.js",
  "@tesseract.js-data/vie/4.0.0_best_int/vie.traineddata.gz",
  "pdfjs-dist/build/pdf.worker.min.mjs",
])
  copyFileSync("node_modules/" + name, "public/reader/" + name.split("/").at(-1))
