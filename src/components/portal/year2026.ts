// Тойм: зөвхөн 2026 он — жилийн дөрвөн үе, үе бүрт онцлох мөчүүд.
// Онцлох мөчүүд одоогоор ЖИШЭЭ — бодит текст ирмэгц энд солино (sample: false болгоно).
export type Chapter = { label: string; months: [number, number]; title: string; highlights: string[]; sample: boolean };

export const YEAR = 2026;

export const chapters: Chapter[] = [
  { label: "1–3-р сар", months: [1, 3], title: "Жилийн эхлэл", sample: true, highlights: ["Шинэ оны зорилгоо тавьсан", "Шинэ хамт олон нэгдсэн", "Цагаан сарын баяр"] },
  { label: "4–6-р сар", months: [4, 6], title: "Хаврын эрч", sample: true, highlights: ["Шинэ төслүүд эхэлсэн", "Багийн сургалт", "Хаврын аян"] },
  { label: "7–9-р сар", months: [7, 9], title: "Зуны тайз", sample: true, highlights: ["Наадмын амралт", "Багийн аялал", "Шинэ бүтээгдэхүүн"] },
  { label: "10–12-р сар", months: [10, 12], title: "Ойн улирал", sample: true, highlights: ["TechPack 5 жилийн ой", "MCSTechNight Show", "Та энэ шоуны тусгай зочин ✦"] },
];

/** 2026 онд нэгдсэн бол тэр үеийн дугаар (0–3), өмнө нь нэгдсэн бол -1 */
export function joinedChapter(hiredOn: string) {
  if (Number(hiredOn.slice(0, 4)) !== YEAR) return -1;
  const month = Number(hiredOn.slice(5, 7));
  return chapters.findIndex((c) => month >= c.months[0] && month <= c.months[1]);
}
