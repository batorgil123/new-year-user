// Хот бол цэс: барилга бүр шоуны нэг сегмент, сегмент бүр өөрийн route-тэй
import type { BuildingId } from "@/components/city/cityEngine";
import type { IconName } from "@/components/city/PixelIcon";
import { mn } from "@/locales/mn";

export type Feature = {
  id: BuildingId;
  path: string;
  tab: string;
  icon: IconName;
  title: string;
  line: string;
  action: string;
};

export const features: Feature[] = [
  {
    id: "tower",
    path: "/countdown",
    tab: "Шинэ он",
    icon: "tower",
    title: "Showtime",
    line: "Шинэ жилийн үдэшлэг эхлэхэд үлдсэн хугацаа",
    action: "Wrap up",
  },
  {
    id: "tree",
    path: "/tree",
    tab: "Гацуур",
    icon: "tree",
    title: "Centre Stage",
    line: "Хамт олныхоо модыг чимэглээрэй",
    action: "Мод чимэглэх",
  },
  {
    id: "cafe",
    path: "/games",
    tab: mn.hub.tab,
    icon: "cup",
    title: mn.hub.title,
    line: mn.hub.line,
    action: mn.hub.action,
  },
  {
    id: "hall",
    path: "/recap",
    tab: "Тойм",
    icon: "hall",
    title: "Wrap Up",
    line: "Өнгөрсөн жилийн ололт амжилтуудыг эргэн нэг санацгаая.",
    action: "Эргэн санах",
  },
  {
    id: "neighbour",
    path: "/agenda",
    tab: "Хөтөч",
    icon: "clock",
    title: "Run of Show",
    line: "",
    action: "Хөтөлбөр нээх",
  },
  {
    id: "blocks",
    // Ширээ Хөтөч хуудсанд нэгдсэн: барилга дээр дарахад тийшээ очно
    path: "/agenda",
    tab: "Ширээ",
    icon: "team",
    title: "Your Table",
    line: "Та аль ширээнд, хэнтэй хамт суухаа шалгаарай.",
    action: "Ширээгээ харах",
  },
];

/** Доод цэсний товчнууд: Ширээ нь Хөтөч дотор байгаа тул тусдаа товчгүй */
export const tabFeatures = features.filter((f) => f.id !== "blocks");

export const featureById = Object.fromEntries(
  features.map((f) => [f.id, f]),
) as Record<BuildingId, Feature>;
export const labels = Object.fromEntries(
  features.map((f) => [f.id, f.title]),
) as Record<BuildingId, string>;

/** Route-д харгалзах барилга (хотод тодруулна); нүүр хуудсанд null */
export function featureForPath(pathname: string): BuildingId | null {
  if (pathname === "/organizer") return "cafe";
  const hit = features.find(
    (f) => pathname === f.path || pathname.startsWith(`${f.path}/`),
  );
  return hit?.id ?? null;
}

/** Цасан ширхэг бүтэн дэлгэцийн сегментүүд дээр л орно */
export const snowPaths = ["/login", "/countdown", "/tree", "/agenda", "/table"];

/** `?next=` зөвхөн энэ сайтын доторх зам байж болно */
export function safeNext(raw: string | null): string | null {
  return raw &&
    raw.startsWith("/") &&
    !raw.startsWith("//") &&
    !raw.startsWith("/login")
    ? raw
    : null;
}
