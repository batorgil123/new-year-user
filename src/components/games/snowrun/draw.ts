// Цасан гүйлт pixel art: drawn at 240×150 and scaled up with crisp pixels.
// Looks only: the simulation (sim.ts) decides what happens.
import { OBSTACLES, type Obstacle, type ObstacleKind } from "./sim";

export const W = 240;
export const H = 150;
/** The snow line, and how many mm one pixel is */
const GROUND = 126;
const MM_PER_PX = 75;
/** Where the runner stands on screen */
export const RUNNER_X = 28;

/** One sprite: rows of palette letters, "." is empty */
type Sprite = string[];

const PAL: Record<string, string> = {
  r: "#c8323c", R: "#8e2430", w: "#f4f7fb", W: "#cfd9e6", s: "#f1c7a5", b: "#3a5a9a", B: "#1c2533",
  k: "#3b2a20", y: "#ffd34d", Y: "#e8b54a", o: "#e8782a", g: "#2f8a68", G: "#1f4a35", t: "#4a3626",
  i: "#bfe3f5", I: "#7fb5d6", m: "#6b7486", M: "#3d4454", e: "#1c2533",
};

// The runner: a kid in a red coat, white scarf and blue hat, facing right
const RUN_A: Sprite = [
  "....yy......",
  "...bbbb.....",
  "..bbbbbb....",
  "..wwwwwww...",
  "..sssssse...",
  "..ssssss....",
  "...wwww.....",
  "wwwwwwwrr...",
  "..rrrrrrrr..",
  ".rrrrrrrRs..",
  ".rRrrrrrR...",
  "..rrrrrrr...",
  "..BBBBBB....",
  "..BB..BBB...",
  ".BB.....BB..",
  ".BB......k..",
  "kk.......kk.",
  "kk..........",
];
const RUN_B: Sprite = [
  "....yy......",
  "...bbbb.....",
  "..bbbbbb....",
  "..wwwwwww...",
  "..sssssse...",
  "..ssssss....",
  "...wwww.....",
  ".wwwwwwrr...",
  "w.rrrrrrrr..",
  "..rrrrrrrs..",
  "..rRrrrrR...",
  "..rrrrrrr...",
  "...BBBBB....",
  "...BBBB.....",
  "...BBBB.....",
  "....BB......",
  "...kkk......",
  "...kkk......",
];
const JUMP_S: Sprite = [
  "....yy......",
  "...bbbb.....",
  "..bbbbbb....",
  "..wwwwwww...",
  "..sssssse...",
  "..ssssss.s..",
  "...wwww.rr..",
  "wwwwwwwrr...",
  "..rrrrrrr...",
  ".srrrrrrR...",
  "..rRrrrrr...",
  "..rrrrrrr...",
  "..BBBBBBB...",
  "..BBBBBBBB..",
  "...BB..kk...",
  "...kk.......",
  "............",
  "............",
];
const DUCK_S: Sprite = [
  "...........yy...",
  "........bbbbb...",
  ".......bbbbbbb..",
  "wwww...wwwwwwww.",
  "..wrrrrrssssse..",
  ".rrrrrrrrssss...",
  "rrRrrrrrrrr.s...",
  "BBBBBBBBBBB.....",
  "BB.kk....BB.....",
  "kk........kk....",
];

const GIFT: Sprite = [
  "..y..y..",
  "...yy...",
  "rrryyrrr",
  "rrryyrrr",
  "yyyyyyyy",
  "rrryyrrr",
  "RRRyyRRR",
  "RRRYYRRR",
];
const SNOWMAN: Sprite = [
  "...BBB...",
  "...BBB...",
  "..BBBBB..",
  "..wwwww..",
  "..wewew..",
  "..wwoow..",
  "...www...",
  "..rrrrr..",
  ".wwwrwww.",
  ".wwwwwww.",
  "wwwwewwww",
  "wwwwwwwww",
  "wwwwewwww",
  ".wwwwwww.",
  ".WwwwwwW.",
  "..WWWWW..",
];
const TREE: Sprite = [
  ".....yy.....",
  ".....yy.....",
  ".....gg.....",
  "....wgGw....",
  "....gggg....",
  "...gGgggg...",
  "..wwgGggww..",
  "...ggggGg...",
  "..gggrgggg..",
  ".gGggggGggg.",
  ".wwwgGggwww.",
  "..ggggggGg..",
  ".gggggyggGg.",
  "ggGgggggggGg",
  "gggggrggggGg",
  "wwwgGggggwww",
  "ggggggGggggg",
  "GGGGGGGGGGGG",
  ".....tt.....",
  ".....tt.....",
  ".....tt.....",
];
const ICE: Sprite = [
  "..wwwwiiiiiiiiww...",
  ".wiiiiiiwwiiiiiiii.",
  "iiwwiiiiiiiiiiwwiiI",
  "iiiiiiiIIiiiiiiiiII",
  "IIIIIIIIIIIIIIIIIII",
];
const DRONE_A: Sprite = [
  "mmmm...mmmm",
  "...m...m...",
  "..MMMMMMM..",
  ".MMmmrmmMM.",
  "..M.....M..",
];
const DRONE_B: Sprite = [
  ".mm.....mm.",
  "...m...m...",
  "..MMMMMMM..",
  ".MMmmMmmMM.",
  "..M.....M..",
];

function sprite(c: CanvasRenderingContext2D, s: Sprite, x: number, y: number, alpha = 1) {
  c.globalAlpha = alpha;
  for (let r = 0; r < s.length; r++) {
    const row = s[r];
    for (let k = 0; k < row.length; k++) {
      const ch = row[k];
      if (ch === ".") continue;
      c.fillStyle = PAL[ch];
      c.fillRect(Math.round(x) + k, Math.round(y) + r, 1, 1);
    }
  }
  c.globalAlpha = 1;
}

const OBSTACLE_ART: Record<ObstacleKind, Sprite> = {
  gift: GIFT, snowman: SNOWMAN, tree: TREE, ice: ICE, droneHigh: DRONE_A, droneLow: DRONE_A,
};

// ---- colours that change between day and night ----
type RGB = [number, number, number];
const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
const mix = (a: string, b: string, t: number) => {
  const [x, y] = [hex(a), hex(b)];
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(",")})`;
};

/** 0 by day, 1 at night; eases over 40 m around each swap */
export function nightness(mm: number, dayMm: number) {
  const phase = mm / dayMm;
  const k = Math.floor(phase);
  const into = (phase - k) * dayMm;
  const edge = 40_000;
  const night = k % 2 === 1 ? 1 : 0;
  if (into < edge && k > 0) {
    const t = into / edge;
    return night ? t : 1 - t;
  }
  return night;
}

/** Fixed, made-up but stable positions for stars, hills, blocks and flakes */
function rand(i: number) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export type View = {
  mm: number;
  /** Runner height above the snow, mm */
  y: number;
  ducking: boolean;
  grounded: boolean;
  frame: number;
  crashed: boolean;
  course: readonly Obstacle[];
  dayMm: number;
  finishMm: number;
  /** Real time in ms, for snow and blinking lights (still with reduced motion) */
  t: number;
  still: boolean;
};

export function drawScene(c: CanvasRenderingContext2D, v: View) {
  const n = nightness(v.mm, v.dayMm);
  const px = v.mm / MM_PER_PX;

  // sky
  const sky = c.createLinearGradient(0, 0, 0, GROUND);
  sky.addColorStop(0, mix("#9fb6d4", "#0f1630", n));
  sky.addColorStop(1, mix("#e4ebf4", "#26315a", n));
  c.fillStyle = sky;
  c.fillRect(0, 0, W, GROUND);

  // stars and moon at night
  if (n > 0) {
    c.globalAlpha = n;
    for (let i = 0; i < 40; i++) {
      const sx = Math.floor(rand(i) * W), sy = Math.floor(rand(i + 99) * 70);
      const tw = v.still ? 1 : 0.6 + 0.4 * Math.sin(v.t / 400 + i);
      c.fillStyle = `rgba(255,241,214,${tw})`;
      c.fillRect(sx, sy, 1, 1);
    }
    c.fillStyle = "#fff1d6";
    c.beginPath(); c.arc(196, 24, 8, 0, Math.PI * 2); c.fill();
    c.fillStyle = mix("#9fb6d4", "#0f1630", n);
    c.beginPath(); c.arc(200, 21, 7, 0, Math.PI * 2); c.fill();
    c.globalAlpha = 1;
  } else {
    c.fillStyle = "rgba(255,244,214,.9)";
    c.beginPath(); c.arc(196, 26, 7, 0, Math.PI * 2); c.fill();
  }

  // far mountains (slow), then the city (faster)
  c.fillStyle = mix("#b6c3d6", "#28335a", n);
  const mOff = (px * 0.05) % 160;
  c.beginPath(); c.moveTo(0, GROUND);
  for (let x = -160; x <= W + 160; x += 40) {
    const i = Math.floor((x + Math.floor(px * 0.05 / 160) * 160) / 40);
    c.lineTo(x - mOff, GROUND - 40 - rand(i) * 34);
    c.lineTo(x - mOff + 20, GROUND - 22 - rand(i + 7) * 20);
  }
  c.lineTo(W, GROUND); c.closePath(); c.fill();

  const cityShift = px * 0.18;
  const first = Math.floor(cityShift / 26) - 1;
  for (let i = first; i < first + 16; i++) {
    const x = i * 26 - cityShift;
    const bw = 16 + Math.floor(rand(i) * 8), bh = 18 + Math.floor(rand(i + 50) * 34);
    c.fillStyle = mix("#8a97ab", "#1b2442", n);
    c.fillRect(Math.round(x), GROUND - bh, bw, bh);
    c.fillStyle = mix("#f4f7fb", "#cfd9e6", n);
    c.fillRect(Math.round(x) - 1, GROUND - bh - 2, bw + 2, 2);
    // lit windows at night
    if (n > 0.2) {
      c.globalAlpha = n;
      for (let wy = GROUND - bh + 4; wy < GROUND - 4; wy += 5)
        for (let wx = 3; wx < bw - 2; wx += 4)
          if (rand(i * 31 + wx * 7 + wy) > 0.55) {
            c.fillStyle = rand(i + wx + wy) > 0.5 ? "#ffc46b" : "#ffe2a8";
            c.fillRect(Math.round(x) + wx, wy, 2, 2);
          }
      c.globalAlpha = 1;
    }
  }

  // snow ground with tracks that scroll at full speed
  c.fillStyle = mix("#f4f7fb", "#c9d3e6", n);
  c.fillRect(0, GROUND, W, H - GROUND);
  c.fillStyle = mix("#dfe6ef", "#9eabc6", n);
  c.fillRect(0, GROUND, W, 1);
  const gOff = px % 24;
  for (let x = -gOff; x < W; x += 24) {
    c.fillRect(Math.round(x), GROUND + 6, 6, 1);
    c.fillRect(Math.round(x + 12), GROUND + 13, 3, 1);
    c.fillRect(Math.round(x + 5), GROUND + 20, 8, 1);
  }

  // distance posts every 100 m, and the finish banner
  c.font = "7px 'Pixelify Sans', monospace";
  c.textBaseline = "bottom";
  const firstPost = Math.floor(v.mm / 100_000) * 100_000;
  for (let m = firstPost; m <= v.mm + 30_000; m += 100_000) {
    if (m <= 0 || m >= v.finishMm) continue;
    const x = RUNNER_X + (m - v.mm) / MM_PER_PX;
    if (x < -20 || x > W + 20) continue;
    c.fillStyle = mix("#5a6372", "#8a97ab", n);
    c.fillRect(Math.round(x), GROUND - 14, 1, 14);
    c.fillStyle = "#c8323c";
    c.fillRect(Math.round(x) + 1, GROUND - 14, 12, 7);
    c.fillStyle = "#f4f7fb";
    c.fillText(String(m / 1000), Math.round(x) + 2, GROUND - 7);
  }
  const fx = RUNNER_X + (v.finishMm - v.mm) / MM_PER_PX;
  if (fx < W + 10) {
    for (let r = 0; r < 4; r++)
      for (let k = 0; k < 2; k++) {
        c.fillStyle = (r + k) % 2 ? "#1c2533" : "#f4f7fb";
        c.fillRect(Math.round(fx) + k * 3, GROUND - 40 + r * 3, 3, 3);
      }
    c.fillStyle = "#ffd34d";
    c.fillRect(Math.round(fx), GROUND - 28, 1, 28);
  }

  // obstacles
  for (const o of v.course) {
    const x = RUNNER_X + (o.x - v.mm) / MM_PER_PX;
    const s = OBSTACLES[o.kind];
    if (x > W + 4) break;
    if (x + s.w / MM_PER_PX < -4) continue;
    let art = OBSTACLE_ART[o.kind];
    if (o.kind.startsWith("drone") && !v.still && Math.floor(v.t / 60) % 2) art = DRONE_B;
    const top = GROUND - (s.y + s.h) / MM_PER_PX;
    // stretch-free: sprites are drawn at their size, bottom-aligned to the box
    sprite(c, art, x + (s.w / MM_PER_PX - art[0].length) / 2, top + (s.h / MM_PER_PX - art.length));
    if (o.kind.startsWith("drone")) {
      const blink = v.still || Math.floor(v.t / 300) % 2;
      if (blink) { c.fillStyle = "#ff5a64"; c.fillRect(Math.round(x + 5), Math.round(top + 2), 1, 1); }
      // shadow on the snow
      c.fillStyle = "rgba(28,37,51,.18)";
      c.fillRect(Math.round(x + 2), GROUND + 1, 7, 1);
    }
  }

  // the runner
  const ry = GROUND - v.y / MM_PER_PX;
  const art = v.ducking ? DUCK_S : !v.grounded ? JUMP_S : Math.floor(v.frame / 6) % 2 ? RUN_B : RUN_A;
  const flash = v.crashed && !v.still && Math.floor(v.t / 120) % 2;
  c.fillStyle = "rgba(28,37,51,.18)";
  const shadowW = Math.max(4, 10 - Math.floor(v.y / 250));
  c.fillRect(RUNNER_X + 6 - shadowW / 2, GROUND + 1, shadowW, 1);
  sprite(c, art, RUNNER_X, ry - art.length, flash ? 0.35 : 1);
  if (v.crashed) {
    c.fillStyle = "#f4f7fb";
    for (let i = 0; i < 6; i++) c.fillRect(RUNNER_X + 10 + Math.floor(rand(i) * 8), Math.round(ry - 6 - rand(i + 3) * 10), 2, 2);
  }

  // falling snow (it drifts with the run; frozen with reduced motion)
  c.fillStyle = "rgba(255,255,255,.85)";
  for (let i = 0; i < 46; i++) {
    const speed = 0.4 + rand(i) * 0.6;
    const t = v.still ? 0 : v.t / 1000;
    const x = ((rand(i + 200) * (W + 40) - px * 0.6 * speed - t * 8) % (W + 40) + W + 40) % (W + 40) - 20;
    const y = ((rand(i + 400) * H + t * 22 * speed) % H + H) % H;
    c.fillRect(Math.round(x), Math.round(y), speed > 0.75 ? 2 : 1, speed > 0.75 ? 2 : 1);
  }
}

