// Санах ой card faces: 12×12 voxel-style pixel icons. Each letter is a palette colour;
// the lower-case twin is the same colour's shaded side, which gives the voxel depth.

const PALETTE: Record<string, string> = {
  W: "#f4f7fb", w: "#c9d3e0", // snow
  K: "#1c2533", // slate ink
  T: "#3f909d", t: "#1c5866", // office glass
  G: "#3d8a5c", g: "#1f4a35", // pine
  B: "#c9a874", b: "#4a3626", // tan, trunk
  Y: "#ffd34d", y: "#c99a2e", // gold
  R: "#c8323c", r: "#8e2530", // accent red
  C: "#d9d2c4", // panel block
  S: "#8a96aa", s: "#5a6678", // slate
  L: "#9fd3ff", l: "#5c8cff", // ice
  P: "#f07aa0", p: "#b8557a", // icing
  o: "#f28c38", // carrot
};

const ICONS: Record<string, string[]> = {
  tower: [
    "........WW..", "...TTTTTWw..", "...TtTtTWw..", "...TTTTTWw..", "...ttttTWw..", "...TTTTTWw..",
    "...TtTtTWw..", "...TTTTTWw..", ".WWWWWWWWWw.", ".WRRRRSSSWw.", ".WWWWWWWWww.", "............",
  ],
  tree: [
    ".....Y......", "....YYY.....", ".....G......", "....GGg.....", "...GGRGg....", "....GGg.....",
    "...GGGGg....", "..GGYGGGg...", "...GGGGg....", "..GGGGRGGg..", ".GGGGGGGGGg.", ".....bb.....",
  ],
  cup: [
    "...W..W.....", "....W..W....", "...W..W.....", "............", ".CCCCCCCC...", ".CbbbbbbCww.",
    ".CCCCCCCCw.w", ".CCCCCCCCw.w", ".CCCCCCCCww.", "..CCCCCCw...", ".ssssssssss.", "............",
  ],
  laptop: [
    "............", "..SSSSSSSS..", "..SLLLLLLs..", "..SLTTLLLs..", "..SLLLTTLs..", "..SLLLLLLs..",
    "..SSSSSSSs..", ".wwwwwwwwww.", "WWWWWWWWWWWW", ".wwwwwwwwww.", "............", "............",
  ],
  gift: [
    "............", "...YY..YY...", "....YYYY....", ".RRRRYYRRRr.", ".rrrrYYrrrr.", "..RRRYYRRr..",
    "..RRRYYRRr..", "..RRRYYRRr..", "..RRRYYRRr..", "..rrrYYrrr..", "............", "............",
  ],
  snowflake: [
    "............", ".....L......", "..L..L..L...", "...L.L.L....", "....LLL.....", ".LLLLWLLLL..",
    "....LLL.....", "...L.L.L....", "..L..L..L...", ".....L......", "............", "............",
  ],
  mic: [
    "....SSS.....", "...SwSwS....", "...SSSSS....", "...SwSwS....", "...SSSSS....", "....sss.....",
    "..w..S..w...", "...w.S.w....", "....wSw.....", ".....S......", "...SSSSS....", "............",
  ],
  cake: [
    "............", "..Y.Y.Y.Y.Y.", "..W.W.W.W.W.", "..W.W.W.W.W.", ".PPPPPPPPPPp", ".PWPPWPPWPPp",
    ".WWWWWWWWWWw", ".BBBBBBBBBBb", ".BBBBBBBBBBb", ".bbbbbbbbbbb", "wwwwwwwwwwww", "............",
  ],
  trophy: [
    "............", "...YYYYYYy..", "Y..YYYYYYy.y", "Y..YYYYYYy.y", ".Y.YYYYYYyy.", "...YYYYYYy..",
    "....YYYYy...", ".....YYy....", "......y.....", "....YYYYy...", "...bbbbbbb..", "...bbbbbbb..",
  ],
  snowman: [
    "....RRRR....", "....RRRR....", "...rrrrrr...", "....WWWw....", "....KWKw....", "....WoWw....",
    "...RRRRRr...", "...WWWWWw...", "..WWWKWWWw..", "..WWWWWWWw..", "..WWWKWWWw..", "...wwwwww...",
  ],
};

export default function MemoryIcon({ name, size = 44 }: { name: string; size?: number }) {
  const rows = ICONS[name];
  if (!rows) return null;
  const rects: { x: number; y: number; w: number; fill: string }[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const c = row[x];
      let end = x + 1;
      while (end < row.length && row[end] === c) end++;
      if (PALETTE[c]) rects.push({ x, y, w: end - x, fill: PALETTE[c] });
      x = end;
    }
  });
  return <svg width={size} height={size} viewBox="0 0 12 12" shapeRendering="crispEdges" aria-hidden="true">
    {rects.map((r, i) => <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={r.fill} />)}
  </svg>;
}
