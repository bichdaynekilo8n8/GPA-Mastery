import type { Rule } from "./model"
export const ute: Rule = {
  school: "UTE-UDN",
  source: "QĐ 475/2021 · Điều 9, 11, 12",
  decimals: 1,
  gpaDigits: 2,
  pass: 4,
  passOnly: 5,
  floor: 0,
  replace: "ute",
  bands: ["A", "B", "C", "D", "F"].map((letter, i) => ({
    letter,
    min: [8.5, 7, 5.5, 4, 0][i],
    points: 4 - i,
  })),
  ranks: ["Xuất sắc", "Giỏi", "Khá", "Trung bình", "Yếu", "Kém"].map((name, i) => ({
    name,
    min: [3.6, 3.2, 2.5, 2, 1, 0][i],
  })),
}
export const extended: Rule = {
  ...ute,
  school: "Tùy chỉnh",
  source: "Ví dụ tự cấu hình",
  replace: "best",
  bands: ["A+", "A", "B+", "B", "C+", "C", "D+", "D", "F"].map((letter, i) => ({
    letter,
    min: [9.5, 8.5, 8, 7, 6.5, 5.5, 5, 4, 0][i],
    points: [4, 4, 3.5, 3, 2.5, 2, 1.5, 1, 0][i],
  })),
}
export const round = (v: number, d = 2) => Math.round((v + 1e-10) * 10 ** d) / 10 ** d
export const rank = (g: number | null, r: Rule) =>
  g === null ? "Chưa xếp loại" : (r.ranks.find((b) => g >= b.min)?.name ?? "—")
export const fmt = (n: number | null, d = 2) => (n == null ? "—" : n.toFixed(d))
export const delta = (n: number) => (n > 0 ? "+" : "") + fmt(round(n))
