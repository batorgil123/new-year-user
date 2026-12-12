"use client";

import { useState, type ReactElement } from "react";
import type { GameDay } from "@/lib/games";
import { dateLabel, gameNames, mn } from "@/locales/mn";
import styles from "./roadmap.module.css";

const t = mn.games;
const m = mn.games.map;

// A small pixel board drawn straight on the app's night blue, in a 144 × 170 grid of art pixels:
//   14 → 15 → 16
//   19 ← 18 ← 17
//   20 → 21 → 22
//   tree 24 ← 23
// One road winds through every day, turning round the ends of the rows. The days are
// buttons laid over it in %; trees, lamps, snowmen and gifts fill the gaps.
const W = 144;
const H = 170;
const COLS = [28, 72, 116];
const ROWS = [20, 60, 100, 140];
const TURN_L = 8;
const TURN_R = 136;
const TILE = 24;
const TODAY_TILE = 28;
/** Where each of the 11 days sits */
const SPOTS: [number, number][] = [
  [COLS[0], ROWS[0]], [COLS[1], ROWS[0]], [COLS[2], ROWS[0]],
  [COLS[2], ROWS[1]], [COLS[1], ROWS[1]], [COLS[0], ROWS[1]],
  [COLS[0], ROWS[2]], [COLS[1], ROWS[2]], [COLS[2], ROWS[2]],
  [COLS[2], ROWS[3]], [COLS[1], ROWS[3]],
];
const ROAD = `M${COLS[0]} ${ROWS[0]} H${TURN_R} V${ROWS[1]} H${TURN_L} V${ROWS[2]} H${TURN_R} V${ROWS[3]} H${COLS[1]}`;

// ---- Pixel sprites: one string per row, one character per art pixel ----
const INK: Record<string, string> = {
  g: "#2e7d4f", G: "#1d5a39", s: "#ffffff", t: "#6b4428", y: "#ffd34d", r: "#d63a3a",
  k: "#1c2533", w: "#ffffff", l: "#aab6c6", o: "#f08a24", p: "#8e5bd6", e: "#3aa05a",
  f: "#f3c9a6", m: "#9aa7c7",
};
const TREE = [
  "....y....",
  "....g....",
  "...sgs...",
  "...gGg...",
  "..sgggs..",
  "..ggrgg..",
  ".sgggggs.",
  ".gGgggyg.",
  "sgggggggs",
  "ggggrgGgg",
  "....t....",
  "....t....",
];
const SNOWMAN = [
  "..kkk..",
  "..kkk..",
  ".kkkkk.",
  ".lwwwl.",
  ".wkwkw.",
  ".lwowl.",
  "..rrr..",
  ".lwkwl.",
  "lwwkwwl",
  "lwwwwwl",
  ".lllll.",
];
const GIFT_P = ["..yy..", "ppyypp", "ppyypp", "yyyyyy", "ppyypp", "ppyypp"];
const GIFT_G = ["..rr..", "eerree", "eerree", "rrrrrr", "eerree", "eerree"];
const LAMP = [".mmm.", "myyym", ".yyy.", "..m..", "..m..", "..m..", "..m..", "..m..", "..m..", "..m..", "..m..", ".mmm."];
const SANTA = [
  "......w..",
  ".....rr..",
  "....rrr..",
  "...rrrr..",
  "..wwwwww.",
  "..fkffk..",
  "..fffff..",
  ".rwwwwwr.",
  ".rrwwwrr.",
  ".rrkykrr.",
  ".rrrrrrr.",
  "..kk.kk..",
];

/** A sprite as rects, one per run of same-coloured pixels in a row */
function Sprite({ rows, x, y, scale = 1 }: { rows: string[]; x: number; y: number; scale?: number }) {
  const rects: ReactElement[] = [];
  rows.forEach((row, j) => {
    let i = 0;
    while (i < row.length) {
      const c = row[i];
      let n = 1;
      while (row[i + n] === c) n++;
      if (c !== ".") rects.push(<rect key={`${j}-${i}`} x={x + i * scale} y={y + j * scale} width={n * scale} height={scale} fill={INK[c]} />);
      i += n;
    }
  });
  return <g>{rects}</g>;
}

/** The scenery: [sprite, x, y, scale] in art pixels, kept clear of roads, days and points */
const DECOR: [string[], number, number, number?][] = [
  [LAMP, 48, 1], [TREE, 88, 2], [TREE, 1, 1],
  [SNOWMAN, 46, 31], [TREE, 88, 29], [GIFT_P, 97, 40], [LAMP, 4, 30],
  [GIFT_G, 42, 78], [GIFT_P, 50, 80], [TREE, 89, 70], [SNOWMAN, 132, 74],
  [TREE, 46, 109], [LAMP, 93, 110], [TREE, 1, 112],
  [TREE, 14, 124, 2],
];

/** Santa's box (art pixels) when he sits on a tile at (x, y): up and to the right of it */
const santaBox = (x: number, y: number) => [x + 8, y - 29, x + 25, y - 7];
const sizeOf = (rows: string[], s = 1) => [rows[0].length * s, rows.length * s];
/** The scenery, minus anything Santa would sit on today */
function scenery(today: [number, number] | null) {
  if (!today) return DECOR;
  const [l, t, r, b] = santaBox(...today);
  return DECOR.filter(([rows, x, y, s]) => {
    const [w, h] = sizeOf(rows, s);
    return x + w <= l || x >= r || y + h <= t || y >= b;
  });
}

/**
 * The 11 game days as a small snowy pixel board (GAMES_SPEC §4): Dec 14 top left, the
 * finale next to the big tree; each played day shows its points underneath and Santa sits
 * on today. Tapping today opens its game (before 12:00: says when); tapping another day
 * tells what it holds.
 */
export default function RoadMap({ gameDay, waiting, onPlay, playable }: {
  gameDay: GameDay;
  /** Before 12:00: today's game shows but can't start yet */
  waiting: boolean;
  onPlay: (game: string) => void;
  playable: (game: string) => boolean;
}) {
  const cal = gameDay.calendar;
  const [sel, setSel] = useState<number | null>(null);
  const d = sel !== null ? cal[sel] : null;
  const todayIdx = cal.findIndex((c) => c.status === "today");
  const decor = scenery(todayIdx >= 0 ? SPOTS[todayIdx] ?? null : null);
  const isFinal = (i: number) => i === cal.length - 1;
  const pts = (n?: number) => (n ?? 0).toLocaleString("en-US");

  return <div className={styles.wrap}>
    <div className={styles.board} style={{ aspectRatio: `${W} / ${H}` }}>
      <svg viewBox={`0 0 ${W} ${H}`} className={styles.svg} shapeRendering="crispEdges" aria-hidden="true">
        {/* A few falling snowflakes */}
        {Array.from({ length: 28 }, (_, i) => <rect key={i} x={(i * 37 + 5) % W} y={(i * 53 + 7) % H} width="1" height="1" fill="#fff1d6" opacity={i % 3 ? 0.35 : 0.6} />)}
        {/* Lamp glows under the sprites */}
        <defs>
          <radialGradient id="roadLampGlow">
            <stop offset="0" stopColor="#ffd34d" stopOpacity="0.55" />
            <stop offset="1" stopColor="#ffd34d" stopOpacity="0" />
          </radialGradient>
        </defs>
        {decor.filter(([s]) => s === LAMP).map(([, x, y], i) => <circle key={i} cx={x + 2.5} cy={y + 2} r="8" fill="url(#roadLampGlow)" shapeRendering="auto" />)}
        {/* The road: a lighter strip with snowy edges and gold centre dashes */}
        <path d={ROAD} className={styles.edge} />
        <path d={ROAD} className={styles.asphalt} />
        <path d={ROAD} className={styles.dash} />
        {decor.map(([rows, x, y, s], i) => <Sprite key={i} rows={rows} x={x} y={y} scale={s} />)}
      </svg>
      <ol className={styles.nodes} aria-label={m.label}>
        {cal.map((day, i) => {
          const [x, y] = SPOTS[i] ?? SPOTS[SPOTS.length - 1];
          const final = isFinal(i);
          const today = day.status === "today";
          const size = today ? TODAY_TILE : TILE;
          const under = day.status === "played" ? `★ ${pts(day.points)}`
            : day.status === "missed" ? "–"
            : final ? m.final : "";
          return <li key={day.day} data-status={day.status} data-final={final ? "" : undefined}
            aria-label={`${dateLabel(day.day)}, ${gameNames[day.game]}, ${t.status[day.status]}${day.status === "played" ? `, ${pts(day.points)} оноо` : ""}`}
            aria-current={today ? "date" : undefined}
            style={{ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`, width: `${(size / W) * 100}%` }}>
            <button type="button" className={styles.node} aria-pressed={sel === i}
              aria-label={`${dateLabel(day.day)}: ${gameNames[day.game]}`} onClick={() => {
                if (today && !waiting && playable(day.game)) onPlay(day.game);
                else setSel(sel === i ? null : i);
              }}>
              <span className={styles.num}>{Number(day.day.slice(8))}</span>
            </button>
            {today && <svg className={styles.santa} viewBox="0 0 9 12" shapeRendering="crispEdges" aria-hidden="true"><Sprite rows={SANTA} x={0} y={0} /></svg>}
            {under && <span className={styles.under} aria-hidden="true">{under}</span>}
          </li>;
        })}
      </ol>
    </div>
    {d && sel !== null && <div className={styles.info} aria-live="polite">
      <p className={styles.infoTitle}><strong>{dateLabel(d.day)}</strong> · {isFinal(sel) ? `${m.final} · ` : ""}{gameNames[d.game]}</p>
      <p className={styles.infoLine}>{
        d.status === "today" ? (waiting ? t.opensAt("12:00") : gameDay.todayAttempt === "finished" || gameDay.todayAttempt === "expired" ? m.todayPlayed : m.todayOpen)
          : d.status === "played" ? `${m.played} · ${pts(d.points)} оноо` : d.status === "missed" ? m.missed : m.locked(dateLabel(d.day))
      }</p>
    </div>}
  </div>;
}
