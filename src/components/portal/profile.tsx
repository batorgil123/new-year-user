import type { ReactNode } from "react";
import type { Profile } from "./SessionProvider";
import styles from "./new-year.module.css";

// Профайлын туслах функцүүд: ажилласан хугацаа, мөр тасрахгүй нэр, жишээ өгөгдөл

const mockHiredOn = "2022-03-14";
const mockHighlights = [
  "Энэ жил 12 төсөл амжилттай хүлээлгэн өглөө 🚀",
  "Хамт олондоо 48 удаа тусалж, дэмжлэг үзүүлсэн",
  "Шинэ системийг 3 сарын дотор нэвтрүүлэхэд гол үүрэг гүйцэтгэсэн",
  "Хамгийн их \"Баярлалаа\" сонссон 5 хүний нэг ✦",
];

/** Тоймд хэрэглэх өгөгдөл; профайлд байхгүй бол жишээгээр нөхнө */
export function recapData(profile: Profile) {
  return {
    hiredOn: profile.hiredOn || mockHiredOn,
    highlights: (profile.wrapUps || profile.highlights.length) ? profile.highlights : mockHighlights,
    sample: !profile.hiredOn || (!profile.wrapUps && !profile.highlights.length),
  };
}

const dateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ulaanbaatar", year: "numeric", month: "2-digit", day: "2-digit",
});

export function tenureMonths(hiredOn: string) {
  const parts = Object.fromEntries(dateFormat.formatToParts().map(({ type, value }) => [type, Number(value)]));
  const [year, month, day] = hiredOn.split("-").map(Number);
  return Math.max(0, (parts.year - year) * 12 + parts.month - month - Number(parts.day < day));
}

export function tenure(hiredOn: string) {
  const months = tenureMonths(hiredOn);
  if (months === 0) return "1 сараас бага";
  return [months >= 12 ? `${Math.floor(months / 12)} жил` : "", months % 12 ? `${months % 12} сар` : ""].filter(Boolean).join(" ");
}

// Зураасаар (Бат-Оргил, TechPack-д) мөр тасрахгүй байлгах
export const noBreak = (text: string) => text.replace(/-/g, "‑");

export function Sample({ children = "Жишээ" }: { children?: ReactNode }) {
  return <span className={styles.sample}>{children}</span>;
}
