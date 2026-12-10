// Хот бол цэс: барилга бүр шоуны нэг сегмент, сегмент бүр өөрийн route-тэй
import type { BuildingId } from "@/components/city/cityEngine";
import type { IconName } from "@/components/city/PixelIcon";
import { mn } from "@/locales/mn";

export type Feature = { id: BuildingId; path: string; tab: string; icon: IconName; place: string; title: string; line: string; action: string };

export const features: Feature[] = [
  { id: "tower", path: "/countdown", tab: "Шинэ он", icon: "tower", place: "Central Park Tower", title: "Showtime", line: "Шинэ он хүртэлх тоолол эхэллээ. LED дэлгэц секунд бүрийг тоолж байна.", action: "Тоололд орох" },
  { id: "tree", path: "/tree", tab: "Гацуур", icon: "tree", place: "Талбайн гацуур", title: "Centre Stage", line: "Өнөө оройн гол од бол гацуур. Хамт олны захидлыг уншаад өөрийнхөө үгийг өлгөөрэй.", action: "Тайзан дээр гарах" },
  { id: "cafe", path: "/games", tab: mn.hub.tab, icon: "cup", place: mn.hub.place, title: mn.hub.title, line: mn.hub.line, action: mn.hub.action },
  { id: "hall", path: "/recap", tab: "Тойм", icon: "hall", place: "Хотын ордон", title: "Previously on MCSTechNight", line: "Season 1-ээс 5 хүртэл: өмнөх ангиудад юу болсныг эргэн харъя.", action: "Ангиудыг үзэх" },
  { id: "neighbour", path: "/agenda", tab: "Хөтөч", icon: "clock", place: "Ногоон цамхаг", title: "Run of Show", line: "Өнөө оройн хөтөлбөр, тоглоомын цаг.", action: "Хөтөлбөр нээх" },
  { id: "blocks", path: "/table", tab: "Ширээ", icon: "team", place: "Панел байрууд", title: "Your Table", line: "Таны ширээ, хамт суух хүмүүс, тоглоомын цаг.", action: "Ширээгээ харах" },
];

export const featureById = Object.fromEntries(features.map((f) => [f.id, f])) as Record<BuildingId, Feature>;
export const labels = Object.fromEntries(features.map((f) => [f.id, f.title])) as Record<BuildingId, string>;

/** Route-д харгалзах барилга (хотод тодруулна); нүүр хуудсанд null */
export function featureForPath(pathname: string): BuildingId | null {
  if (pathname === "/organizer") return "cafe";
  const hit = features.find((f) => pathname === f.path || pathname.startsWith(`${f.path}/`));
  return hit?.id ?? null;
}

/** Цасан ширхэг бүтэн дэлгэцийн сегментүүд дээр л орно */
export const snowPaths = ["/login", "/countdown", "/tree", "/agenda", "/table"];

/** `?next=` зөвхөн энэ сайтын доторх зам байж болно */
export function safeNext(raw: string | null): string | null {
  return raw && raw.startsWith("/") && !raw.startsWith("//") && !raw.startsWith("/login") ? raw : null;
}
