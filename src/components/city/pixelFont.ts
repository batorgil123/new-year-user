// 3x5 пиксел фонт — LED дэлгэц, барилгын бичигт (canvas дээр зурна)
const GLYPHS: Record<string, string> = {
  "0": "111101101101111", "1": "010110010010111", "2": "111001111100111",
  "3": "111001111001111", "4": "101101111001001", "5": "111100111001111",
  "6": "111100111101111", "7": "111001001001001", "8": "111101111101111",
  "9": "111101111001111", ":": "000010000010000", "!": "010010010000010",
  "-": "000000111000000", " ": "000000000000000", "·": "000000010000000",
  A: "010101111101101", C: "011100100100011", D: "110101101101110",
  E: "111100110100111", F: "111100110100100", H: "101101111101101",
  K: "101101110101101", L: "100100100100111", N: "110101101101101",
  P: "110101110100100", R: "110101110101101", T: "111010010010010",
  Y: "101101010010010",
  B: "110101110101110", G: "011100101101011", I: "111010010010111",
  M: "101111111101101", O: "010101101101010", S: "011100010001110",
  U: "101101101101111", W: "101101101111101",
};

export function pixelTextWidth(text: string, scale: number) {
  return Math.max(0, text.length * 4 - 1) * scale;
}

export function drawPixelText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  scale: number,
  color: string,
) {
  ctx.fillStyle = color;
  let cx = Math.round(x);
  for (const ch of text.toUpperCase()) {
    const glyph = GLYPHS[ch] ?? GLYPHS[" "];
    for (let i = 0; i < 15; i++) {
      if (glyph[i] === "1") ctx.fillRect(cx + (i % 3) * scale, Math.round(y) + Math.floor(i / 3) * scale, scale, scale);
    }
    cx += 4 * scale;
  }
}
