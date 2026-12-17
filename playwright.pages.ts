import { defineConfig } from "@playwright/test"
import config from "./playwright.config"
process.env.TEST_PWA = "1"
const url = "http://127.0.0.1:4187" + (process.env.PAGES_BASE || "/GPA-Mastery/")
export default defineConfig(config, {
  webServer: {
    command: "npm run preview:pages -- --host 127.0.0.1 --port 4187 --strictPort",
    url,
  },
  use: { baseURL: url },
})
