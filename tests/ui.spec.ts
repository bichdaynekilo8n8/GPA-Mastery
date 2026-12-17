import { test, expect, type Page } from "@playwright/test"
const btn = (p: Page, name: string) => p.getByRole("button", { name, exact: true })
async function go(p: Page, name: string) {
  if (await btn(p, "Menu").isVisible()) await btn(p, "Menu").click()
  await p.locator("nav").getByRole("button", { name, exact: true }).click()
}
test.beforeEach(async ({ page }) => {
  await page.goto("./")
  await expect(page.getByRole("heading", { name: "Tổng quan học tập" })).toBeVisible()
})
test("Nhập tổng kết → lưu, hoàn tác, làm lại, IndexedDB", async ({ page }) => {
  await btn(page, "Thêm môn").click()
  await page.getByLabel("Tên học phần", { exact: true }).fill("Tin ứng dụng")
  await page.getByLabel("Mã môn", { exact: true }).fill("QA101")
  await btn(page, "Nhập tổng kết").click()
  await page.getByLabel("Điểm", { exact: true }).fill("8.45")
  await expect(page.getByRole("dialog")).toContainText("8.5 · A")
  await btn(page, "Lưu học phần").click()
  await go(page, "Bảng điểm")
  const qa = page.getByText("QA101", { exact: true })
  await expect(qa).toHaveCount(1)
  await btn(page, "Hoàn tác").click()
  await expect(qa).toHaveCount(0)
  await btn(page, "Làm lại").click()
  await expect(qa).toHaveCount(1)
  await page.reload()
  await expect(page.locator("h1")).toBeVisible()
  await go(page, "Bảng điểm")
  await expect(qa).toHaveCount(1)
})
test("Kịch bản, bộ tính, tối ưu và các trang lập kế hoạch", async ({ page }) => {
  const first = page.locator(".metric").first()
  const before = await first.innerText()
  await go(page, "Mô phỏng GPA")
  await page.getByRole("slider").first().press("Home")
  await btn(page, "Lưu kịch bản").click()
  await btn(page, "Nhân bản").click()
  await expect(page.locator("tbody tr")).toHaveCount(2)
  await go(page, "Tổng quan")
  await expect(first).toHaveText(before, { useInnerText: true })
  for (const title of [
    "Tính điểm",
    "Tối ưu GPA",
    "Học cải thiện",
    "Lộ trình tốt nghiệp",
    "Kế hoạch học tập",
    "Cài đặt",
  ]) {
    await go(page, title)
    await expect(page.locator("h1")).toHaveText(title)
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1))
      .toBe(true)
  }
})
test("CSV không tự ghi khi xem trước", async ({ page }) => {
  await go(page, "Bảng điểm")
  await btn(page, "Nhập").click()
  await page.getByLabel("Chọn tệp").setInputFiles({
    name: "test.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("Mã môn,Tên môn,Tín chỉ,Điểm\nZ99,Đồ án,3,8\nZ99,Đồ án,3,9"),
  })
  await expect(page.getByRole("dialog")).toContainText("1 hợp lệ")
  await btn(page, "Nhập các dòng hợp lệ").click()
  await expect(page.getByText("Z99", { exact: true })).toHaveCount(1)
})
test("Bàn phím, hộp thoại và chủ đề", async ({ page }) => {
  await page.keyboard.press("Control+k")
  await expect(page.getByRole("dialog")).toBeVisible()
  await page.keyboard.press("Escape")
  await btn(page, "Giao diện tối").click()
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark")
})
test("Bản production tải lại ngoại tuyến", async ({ page, context }) => {
  test.skip(process.env.TEST_PWA !== "1", "Service worker chỉ chạy trên bản build.")
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await expect
    .poll(() => page.evaluate(async () => !!(await caches.match(new URL("./", location.href).href))))
    .toBe(true)
  await page.reload()
  await expect(page.locator("h1")).toBeVisible()
  await context.setOffline(true)
  await page.reload()
  await expect(page.locator("h1")).toBeVisible()
})

test("Pages mở được hồ sơ cá nhân, tách mẫu, giữ điểm sau tải lại và không gọi API", async ({
  page,
}) => {
  test.skip(
    process.env.TEST_PWA !== "1" || !page.url().includes("/GPA-Mastery/"),
    "Chỉ dành cho bản GitHub Pages",
  )
  const requests: string[] = []
  page.on("request", (r) => {
    if (new URL(r.url()).pathname.includes("/api/")) requests.push(r.url())
  })
  await btn(page, "Hồ sơ").click()
  await btn(page, "Mở hồ sơ cá nhân").click()
  await expect(page.getByRole("dialog")).toHaveCount(0)
  await go(page, "Bảng điểm")
  await btn(page, "Nhập").click()
  await page.getByLabel("Chọn tệp").setInputFiles({
    name: "ketqua.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("Mã HP;Tên học phần;TC;Điểm;Điểm tổng kết\nQA987;Cơ sở dữ liệu;3;2;8,45"),
  })
  await expect(page.getByRole("dialog")).toContainText("8.50")
  await btn(page, "Nhập các dòng hợp lệ").click()
  await expect(page.getByText("QA987", { exact: true })).toHaveCount(1)
  await page.reload()
  await expect(page.locator("h1")).toBeVisible()
  await go(page, "Bảng điểm")
  await expect(page.getByText("QA987", { exact: true })).toHaveCount(1)
  await btn(page, "Hồ sơ").click()
  await btn(page, "Xem dữ liệu mẫu").click()
  await expect(page.getByRole("dialog")).toHaveCount(0)
  await go(page, "Bảng điểm")
  await expect(page.getByText("QA987", { exact: true })).toHaveCount(0)
  expect(requests).toEqual([])
})

test("Pages dùng tư vấn và xuất, đọc lại Excel khi ngoại tuyến", async ({ page, context }, info) => {
  test.skip(
    process.env.TEST_PWA !== "1" || !page.url().includes("/GPA-Mastery/"),
    "Chỉ dành cho bản GitHub Pages",
  )
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.reload()
  await expect(page.locator("h1")).toBeVisible()
  await context.setOffline(true)
  await go(page, "AI Advisor")
  await page.getByLabel("Câu hỏi").fill("GPA hiện tại")
  await btn(page, "Gửi").click()
  await expect(page.getByText(/Đã có điểm · CPA/)).toBeVisible()
  await go(page, "Bảng điểm")
  await btn(page, "Xuất").click()
  const downloads = page.waitForEvent("download", { timeout: 10000 })
  await btn(page, "XLSX").click()
  const file = info.outputPath("bangdiem.xlsx")
  await (await downloads).saveAs(file)
  await page.keyboard.press("Escape")
  await btn(page, "Nhập").click()
  await page.getByLabel("Chọn tệp").setInputFiles(file)
  await expect(page.getByRole("dialog")).toContainText("Trùng ")
  await expect(btn(page, "Nhập các dòng hợp lệ")).toBeDisabled()
})

test("Giữ dữ liệu nếu tải lại ngay trong lượt bấm xác nhận nhập", async ({ page }) => {
  await go(page, "Bảng điểm")
  await btn(page, "Nhập").click()
  await page.getByLabel("Chọn tệp").setInputFiles({
    name: "rapid.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("Mã môn,Tên môn,Tín chỉ,Điểm\nRELOAD1,Kiểm thử,3,8"),
  })
  const save = btn(page, "Nhập các dòng hợp lệ")
  await expect(save).toBeEnabled()
  await Promise.all([
    page.waitForEvent("load"),
    save.evaluate((button: HTMLButtonElement) => {
      button.click()
      location.reload()
    }),
  ])
  await expect(page.locator("h1")).toBeVisible()
  await go(page, "Bảng điểm")
  await expect(page.getByText("RELOAD1", { exact: true })).toHaveCount(1)
})
