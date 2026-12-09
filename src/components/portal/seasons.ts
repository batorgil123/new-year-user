// "Previously on MCSTechNight": компанийн жил бүр нэг улирал (Season 1 = 2022 … Season 5 = 2026).
// Онцлох мөчүүд одоогоор ЖИШЭЭ — бодит текст ирмэгц энд солино (sample: false болгоно).
export type Season = { n: number; year: number; title: string; highlights: string[]; sample: boolean };

export const seasons: Season[] = [
  { n: 1, year: 2022, title: "Нисгэл анги", sample: true, highlights: ["TechPack нээлтээ хийв", "Анхны баг 10 хүрэхгүй хүнтэй эхэлсэн", "Анхны оффисын шинэ жил"] },
  { n: 2, year: 2023, title: "Баг өргөжив", sample: true, highlights: ["Шинэ хэлтсүүд нэмэгдсэн", "Анхны том харилцагчтай гэрээ", "Багийн анхны аялал"] },
  { n: 3, year: 2024, title: "Том тайз", sample: true, highlights: ["Шинэ оффис руу нүүсэн", "Хамт олон 2 дахин өссөн", "Анхны хакатон"] },
  { n: 4, year: 2025, title: "Эрчим нэмэв", sample: true, highlights: ["Шинэ бүтээгдэхүүнээ гаргасан", "Олон улсын төсөлд оролцсон", "Багийн спорт наадам"] },
  { n: 5, year: 2026, title: "Ойн улирал", sample: true, highlights: ["TechPack 5 жилийн ой", "MCSTechNight Show, Season 5", "Та энэ шоуны тусгай зочин ✦"] },
];

// Ажилд орсон он → тухайн хүний анхны улирал (2022-оос өмнө бол Season 1)
export function debutSeason(hiredOn: string) {
  const year = Number(hiredOn.slice(0, 4));
  return Math.min(5, Math.max(1, year - 2021));
}
