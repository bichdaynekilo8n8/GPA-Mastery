import type { Metadata } from "next"
import "@fontsource-variable/inter/index.css"
import "./globals.css"
export const metadata: Metadata = {
  title: "GPA Mastery · Kế hoạch học tập",
  description: "Theo dõi điểm, dự tính kết quả và lên kế hoạch học tập.",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/brand.webp" },
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  )
}
