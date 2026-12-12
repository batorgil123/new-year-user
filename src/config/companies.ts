// Хотод самбараа өлгөсөн компаниуд. Лого: scripts/rasterize-logos.mjs-ээр SVG-ээс хөрвүүлсэн
// пиксел PNG — зөвхөн 3D хотын самбаруудад ашиглана.
import type { IconName } from "@/components/city/PixelIcon";

export type CompanyId = "mcs" | "techpack" | "artiors" | "powerintel" | "em" | "verticalharvest" | "eschool";

export type Company = {
  id: CompanyId;
  name: string;
  /** Хотын аль хэсэгт байгаа (sheet-ийн kicker) */
  place: string;
  icon: IconName;
  /** Пиксел лого (public/), зөвхөн 3D хотод */
  sign: string;
  /** PNG-ийн хэмжээ, px — скриптийн гаралттай ижил байх ёстой */
  size: [number, number];
  /** Нэг өгүүлбэр тайлбар */
  line: string;
};

const TOWER = "Central Park Tower";

export const companies: Company[] = [
  // TODO: replace with the company's own wording
  { id: "mcs", name: "MCS Technologies", place: TOWER, icon: "tower", sign: "/city/logos/mcs.png", size: [48, 13], line: "Технологийн шийдлийг хамтдаа бүтээдэг манай том гэр бүлийн гол баг." },
  // TODO: replace with the company's own wording
  { id: "techpack", name: "TechPack", place: TOWER, icon: "tower", sign: "/city/logos/techpack.png", size: [48, 13], line: "Програм хангамжийн шийдлүүдийг бүтээж, хамт олонтойгоо хамт өсдөг баг." },
  // TODO: replace with the company's own wording
  { id: "artiors", name: "Artiors", place: TOWER, icon: "tower", sign: "/city/logos/artiors.png", size: [36, 36], line: "Бүтээлч санааг бодит ажил болгодог дулаахан хөрш маань." },
  // TODO: replace with the company's own wording
  { id: "powerintel", name: "Power Intel", place: TOWER, icon: "tower", sign: "/city/logos/powerintel.png", size: [48, 31], line: "Шинэ санааг ухаалаг шийдэл болгох гэж өдөр бүр хичээдэг хамт олон." },
  // TODO: replace with the company's own wording
  { id: "em", name: "EM", place: TOWER, icon: "tower", sign: "/city/logos/em.png", size: [48, 28], line: "Хамтын ажиллагаа, шинэ санаагаар урагшилдаг манай хөрш баг." },
  // TODO: replace with the company's own wording
  { id: "verticalharvest", name: "Vertical Harvest", place: "Ногоон хүлэмж", icon: "tree", sign: "/city/logos/verticalharvest.png", size: [48, 17], line: "Өвлийн хүйтэнд ч ногоо ургуулдаг ногоон хөрш маань." },
  // TODO: replace with the company's own wording
  { id: "eschool", name: "eSchool", place: "Сургууль", icon: "hall", sign: "/city/logos/eschool.png", size: [48, 12], line: "Хүүхдийн суралцах аяллыг илүү хялбар, сонирхолтой болгодог баг." },
];

/** Central Park Tower-ийн хажуу ханан дээрх самбарууд, дээрээс доош */
export const towerSigns: CompanyId[] = ["mcs", "techpack", "artiors", "powerintel", "em"];

export const companyById = Object.fromEntries(companies.map((c) => [c.id, c])) as Record<CompanyId, Company>;

export function isCompany(id: string | null | undefined): id is CompanyId {
  return !!id && Object.hasOwn(companyById, id);
}

/** Sheet дээрх UI текст */
export const companyText = {
  close: "Хаах",
};
