// Компанийн SVG логог жижиг пиксел-арт PNG болгоно (зөвхөн 3D хотын самбаруудад).
// Пиксел бүр бүрэн тод эсвэл бүрэн тунгалаг, өнгө нь логоны цөөн үндсэн өнгөнд буулгагдана.
// SVG-г апп-д оруулахгүй: энэ скриптээр нэг удаа хөрвүүлж, PNG-г public/city/logos/-д хадгална.
//
//   node scripts/rasterize-logos.mjs [svg-хавтас]
//
// svg-хавтас анхдагчаар ../logos (репоны хажууд). Playwright-ийн bundled Chromium байхгүй бол
// суулгасан Chrome-оор ажиллана. Хэмжээ өөрчилбөл src/config/companies.ts-ийн `size`-ийг шинэчил.
import { chromium } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const src = resolve(process.argv[2] ?? join(root, "..", "logos"));
const out = join(root, "public", "city", "logos");

// long: урт талын пиксел, өргөн лого харьцаагаа хадгална. Бага байх тусам "пиксел" харагдана.
// crop: viewBox-ийн хэсэг. "MCS technologies" 591x56 тул жижиг хэмжээнд уншигдахгүй —
// тэмдэг + "MCS" хэсгийг л авна.
const LOGOS = [
  { id: "mcs", file: "MSCT logo 1.svg", long: 48, crop: [0, 0, 202, 56] },
  { id: "techpack", file: "TechPack.svg", long: 48 },
  { id: "artiors", file: "Artiors 2.svg", long: 36 },
  { id: "powerintel", file: "Power Intel.svg", long: 48 },
  { id: "em", file: "EM.svg", long: 48 },
  { id: "verticalharvest", file: "Vertical Harvest.svg", long: 48 },
  { id: "eschool", file: "eSchool_bl.svg", long: 48 },
];

function prepare(svg, crop) {
  const box = svg.match(/<svg[^>]*viewBox="([^"]+)"/)[1].split(/[\s,]+/).map(Number);
  const [x, y, w, h] = crop ?? box;
  const head = svg.match(/<svg[^>]*>/)[0];
  const next = head
    .replace(/\swidth="[^"]*"/, ` width="${w}"`)
    .replace(/\sheight="[^"]*"/, ` height="${h}"`)
    .replace(/viewBox="[^"]*"/, `viewBox="${x} ${y} ${w} ${h}"`);
  return { svg: svg.replace(head, next), w, h };
}

async function launch() {
  try {
    return await chromium.launch();
  } catch {
    return chromium.launch({ channel: "chrome" });
  }
}

const browser = await launch();
const page = await browser.newPage();
mkdirSync(out, { recursive: true });

for (const logo of LOGOS) {
  const { svg, w, h } = prepare(readFileSync(join(src, logo.file), "utf8"), logo.crop);
  const scale = logo.long / Math.max(w, h);
  const W = Math.round(w * scale);
  const H = Math.round(h * scale);
  const dataUrl = await page.evaluate(async ({ svg, W, H }) => {
    const img = new Image();
    img.src = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(svg)))}`;
    await img.decode();
    // 8 дахин том зураад нүд бүрийг нэг пиксел болгоно
    const K = 8;
    const big = document.createElement("canvas");
    big.width = W * K;
    big.height = H * K;
    const bctx = big.getContext("2d");
    bctx.drawImage(img, 0, 0, W * K, H * K);
    const src = bctx.getImageData(0, 0, W * K, H * K).data;
    // Үндсэн өнгө: бүрэн тод пикселүүдийн хамгийн олон 4 өнгө (32 түвшинд бөөрөнхийлсөн)
    const counts = new Map();
    for (let i = 0; i < src.length; i += 4) {
      if (src[i + 3] < 250) continue;
      const key = ((src[i] >> 3) << 10) | ((src[i + 1] >> 3) << 5) | (src[i + 2] >> 3);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const palette = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 4)
      .map(([k]) => [((k >> 10) & 31) * 8 + 4, ((k >> 5) & 31) * 8 + 4, (k & 31) * 8 + 4]);
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const ctx = c.getContext("2d");
    const out = ctx.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let a = 0, r = 0, g = 0, b = 0;
      for (let dy = 0; dy < K; dy++) for (let dx = 0; dx < K; dx++) {
        const i = ((y * K + dy) * W * K + x * K + dx) * 4;
        const al = src[i + 3] / 255;
        a += al; r += src[i] * al; g += src[i + 1] * al; b += src[i + 2] * al;
      }
      // Нимгэн зураас алга болохгүйн тулд 42%-иас дээш бүрхэгдсэн нүдийг тод болгоно
      if (a / (K * K) < 0.42) continue;
      const mean = [r / a, g / a, b / a];
      let best = mean, bestD = Infinity;
      for (const p of palette) {
        const d = (p[0] - mean[0]) ** 2 + (p[1] - mean[1]) ** 2 + (p[2] - mean[2]) ** 2;
        if (d < bestD) { bestD = d; best = p; }
      }
      const o = (y * W + x) * 4;
      out.data.set([best[0], best[1], best[2], 255], o);
    }
    ctx.putImageData(out, 0, 0);
    return c.toDataURL("image/png");
  }, { svg, W, H });
  const file = join(out, `${logo.id}.png`);
  writeFileSync(file, Buffer.from(dataUrl.split(",")[1], "base64"));
  console.log(`${logo.id}.png  ${W}x${H}`);
}

await browser.close();
