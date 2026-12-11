"use client";

import { useEffect, useRef, useState } from "react";
import type { HTMLAttributes, KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent, ReactNode, Ref } from "react";
import type { UnblockMove, UnblockPuzzle, UnblockVehicle } from "@/lib/games";
import { mn } from "@/locales/mn";
import portal from "@/components/portal/new-year.module.css";
import styles from "./unblock.module.css";

const t = mn.unblock;
/** Pointer travel (px) before a press becomes a drag */
const DRAG_START = 4;
/** Lets the red car drive out through the gate before the result arrives */
const EXIT_MS = 450;

/** A played move; `from` lets the next slide of the same vehicle merge into it */
type Played = UnblockMove & { from: number };

const along = (v: UnblockVehicle) => (v.dir === "h" ? v.col : v.row);
const cellOf = (v: UnblockVehicle, a: number, n: number) => (v.dir === "h" ? v.row * n + a : a * n + v.col);

/** Each vehicle's position (column if h, row if v) after the moves */
export function replay(puzzle: UnblockPuzzle, moves: UnblockMove[]) {
  const pos = puzzle.vehicles.map(along);
  for (const m of moves) pos[m.v] = m.to;
  return pos;
}

/** How far vehicle i can slide: [lowest, highest] top-left position */
function span(puzzle: UnblockPuzzle, pos: number[], i: number): [number, number] {
  const n = puzzle.size;
  const v = puzzle.vehicles[i];
  const taken = new Set<number>();
  puzzle.vehicles.forEach((w, j) => {
    if (j !== i) for (let k = 0; k < w.len; k++) taken.add(cellOf(w, pos[j] + k, n));
  });
  let lo = pos[i];
  while (lo > 0 && !taken.has(cellOf(v, lo - 1, n))) lo--;
  let hi = pos[i];
  while (hi + v.len < n && !taken.has(cellOf(v, hi + v.len, n))) hi++;
  return [lo, hi];
}

/** A saved board is used only if every move is still legal on this puzzle */
function restore(puzzle: UnblockPuzzle, raw: unknown): Played[] {
  if (!Array.isArray(raw)) return [];
  const pos = puzzle.vehicles.map(along);
  for (const m of raw as Played[]) {
    if (!m || !Number.isInteger(m.v) || !puzzle.vehicles[m.v] || !Number.isInteger(m.to)) return [];
    const [lo, hi] = span(puzzle, pos, m.v);
    if (m.to < lo || m.to > hi || m.from !== pos[m.v]) return [];
    pos[m.v] = m.to;
  }
  return raw as Played[];
}

// ---- Top-down voxel vehicles ----

const RED = "#c8323c";
const CAR_COLORS = ["#ece8dc", "#5c7cc4", "#3f909d", "#c9a874", "#2f8a68", "#8a6fd1", "#d9d2c4"];
const BUS_COLORS = ["#e8b54a", "#3f909d", "#ece8dc"];
const GLASS = "#1b2a4a";
const SNOW = "#f4f7fb";

function shade(hex: string, f: number) {
  const n = parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(f < 0 ? c * (1 + f) : c + (255 - c) * f);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(mix);
  return `rgb(${r} ${g} ${b})`;
}

const colorOf = (v: UnblockVehicle, i: number) =>
  i === 0 ? RED : v.len === 3 ? BUS_COLORS[i % BUS_COLORS.length] : CAR_COLORS[i % CAR_COLORS.length];

/** Drawn lying right (front at the right end), 40 units per cell, then turned for vertical ones. */
function VehicleArt({ v, i }: { v: UnblockVehicle; i: number }) {
  const W = v.len * 40;
  const base = colorOf(v, i);
  const light = shade(base, 0.28);
  const dark = shade(base, -0.35);
  const ours = i === 0;
  const bus = v.len === 3;
  // Ours faces the exit; the rest face either way, so the lot doesn't look parked by a robot
  const flip = !ours && i % 2 === 1;
  const wheels = bus ? [14, W / 2 - 5, W - 24] : [12, W - 22];
  // Light from the top left: vertical ones are turned a quarter, so their strips swap
  const h = v.dir === "h";
  const [near, far] = h ? [light, dark] : [dark, light];
  const body = <>
    <rect x={5} y={h ? 6 : 4} width={W - 7} height={31} fill="rgba(3,8,22,.45)" />
    {wheels.map((x) => <g key={x} fill="#0b1222"><rect x={x} y={3} width={10} height={4} /><rect x={x} y={33} width={10} height={4} /></g>)}
    <rect x={3} y={5} width={W - 6} height={30} fill={base} />
    <rect x={3} y={30} width={W - 6} height={5} fill={far} />
    <rect x={3} y={5} width={W - 6} height={3} fill={near} />
    <g fill="#ffe2a8"><rect x={W - 5} y={8} width={2} height={6} /><rect x={W - 5} y={26} width={2} height={6} /></g>
    <g fill="#ff5a64"><rect x={3} y={8} width={2} height={6} /><rect x={3} y={26} width={2} height={6} /></g>
  </>;
  const top = bus ? <>
    <rect x={7} y={8} width={W - 14} height={24} fill={light} />
    <g fill={GLASS}>
      {Array.from({ length: Math.floor((W - 30) / 12) }, (_, k) => <g key={k}><rect x={12 + k * 12} y={5} width={8} height={3} /><rect x={12 + k * 12} y={32} width={8} height={3} /></g>)}
      <rect x={W - 11} y={8} width={5} height={24} />
    </g>
    <rect x={W / 2 + 6} y={20} width={16} height={8} fill={dark} />
    <rect x={14} y={11} width={W / 2 - 6} height={10} fill={SNOW} />
    <rect x={14} y={21} width={W / 2 - 6} height={2} fill="rgba(150,170,205,.8)" />
    <rect x={18} y={10} width={10} height={1} fill={SNOW} />
  </> : <>
    <rect x={20} y={9} width={W - 46} height={22} fill={light} />
    <g fill={GLASS}><rect x={W - 28} y={9} width={6} height={22} /><rect x={15} y={10} width={5} height={20} /></g>
    <rect x={W - 27} y={11} width={2} height={8} fill="#5c7cc4" />
    {ours ? <g fill="#e8b54a"><rect x={3} y={17} width={W - 6} height={2} /><rect x={3} y={21} width={W - 6} height={2} /></g> : <>
      <rect x={22} y={11} width={W - 52} height={9} fill={SNOW} />
      <rect x={22} y={20} width={W - 52} height={2} fill="rgba(150,170,205,.8)" />
      <rect x={25} y={10} width={8} height={1} fill={SNOW} />
    </>}
  </>;
  const drawn = <g transform={flip ? `translate(${W} 0) scale(-1 1)` : undefined}>{body}{top}</g>;
  return v.dir === "h"
    ? <svg viewBox={`0 0 ${W} 40`} shapeRendering="crispEdges" aria-hidden="true">{drawn}</svg>
    : <svg viewBox={`0 0 40 ${W}`} shapeRendering="crispEdges" aria-hidden="true"><g transform="translate(40 0) rotate(90)">{drawn}</g></svg>;
}

/** The parking lot on its own; also used read-only for the how-to example and the results. */
export function ParkingLot({ puzzle, pos, drag, out, vehicleProps, boardRef, demo, small }: {
  puzzle: UnblockPuzzle; pos: number[];
  /** The vehicle under the finger and how far (px) it is from its cell */
  drag?: { v: number; px: number } | null;
  /** The red car has driven out */
  out?: boolean;
  vehicleProps?: (i: number) => HTMLAttributes<HTMLButtonElement>;
  boardRef?: Ref<HTMLDivElement>;
  demo?: boolean;
  small?: boolean;
}) {
  const n = puzzle.size;
  const pct = (k: number) => `${(k * 100) / n}%`;
  return <div className={styles.lot} data-small={small ? "" : undefined}>
    <div ref={boardRef} className={styles.asphalt} data-demo={demo ? "" : undefined}
      style={{ backgroundSize: `${100 / n}% ${100 / n}%, ${100 / n}% ${100 / n}%, 100% 100%` }} role="group" aria-label={t.board}>
      <span className={styles.gate} style={{ top: pct(puzzle.exitRow), height: pct(1) }} role="img" aria-label={t.exit}>›</span>
      {puzzle.vehicles.map((v, i) => {
        const at = pos[i];
        const h = v.dir === "h";
        const shift = drag?.v === i ? drag.px : 0;
        const kind = i === 0 ? "red" : v.len === 3 ? "bus" : "car";
        const props = vehicleProps?.(i);
        const Tag = props ? "button" : "span";
        return <Tag key={i} type={props ? "button" : undefined} className={styles.vehicle}
          data-v={i} data-red={i === 0 ? "" : undefined} data-drag={drag?.v === i ? "" : undefined}
          data-out={i === 0 && out ? "" : undefined}
          aria-label={t.vehicle(kind, h ? v.row : at, h ? at : v.col, v.dir)}
          style={{
            left: pct(h ? at : v.col), top: pct(h ? v.row : at),
            width: pct(h ? v.len : 1), height: pct(h ? 1 : v.len),
            transform: shift ? `translate${h ? "X" : "Y"}(${shift}px)` : undefined,
          }}
          {...props}>
          <VehicleArt v={v} i={i} />
        </Tag>;
      })}
    </div>
  </div>;
}

// How-to example: the blue car slides down into the free bay, then the red car drives out
const EXAMPLE: UnblockPuzzle = {
  size: 4, exitRow: 1, shortest: 2,
  vehicles: [
    { row: 1, col: 0, len: 2, dir: "h" },
    { row: 0, col: 2, len: 2, dir: "v" },
    { row: 3, col: 0, len: 2, dir: "h" },
    { row: 2, col: 3, len: 2, dir: "v" },
    { row: 0, col: 0, len: 2, dir: "h" },
  ],
};

export function UnblockExample() {
  return <ParkingLot puzzle={EXAMPLE} pos={EXAMPLE.vehicles.map(along)} demo small />;
}

type Drag = {
  v: number; pointerId: number; start: number; from: number;
  /** Allowed offset in cells either way */
  min: number; max: number;
  cell: number; px: number; moving: boolean;
};

/**
 * Interactive game. Drag a vehicle along its own direction; it snaps to the nearest cell.
 * Keyboard: arrow keys slide the focused vehicle one cell. Sends the moves once the red
 * car reaches the exit; the server replays them and counts the moves.
 */
export default function Unblock({ puzzle, storageKey, busy, timer, rejected, devPath, onSolved }: {
  puzzle: UnblockPuzzle; storageKey: string; busy: boolean; timer: ReactNode;
  /** The server refused the last submission */
  rejected: boolean;
  devPath?: UnblockMove[];
  onSolved: (moves: UnblockMove[]) => void;
}) {
  const [moves, setMoves] = useState<Played[]>(() => {
    // A refresh keeps the board; the server timer kept running anyway
    try { return restore(puzzle, JSON.parse(localStorage.getItem(storageKey) ?? "null")); } catch { return []; }
  });
  const [drag, setDrag] = useState<Drag | null>(null);
  const sent = useRef("");
  const boardRef = useRef<HTMLDivElement>(null);
  const devTimers = useRef<number[]>([]);

  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(moves)); } catch { /* storage closed */ }
  }, [moves, storageKey]);
  useEffect(() => () => devTimers.current.forEach((id) => window.clearTimeout(id)), []);

  const pos = replay(puzzle, moves);
  const solved = pos[0] === puzzle.size - 2;
  const locked = busy || solved;

  useEffect(() => {
    if (!solved || busy || drag) return;
    const played = moves.map(({ v, to }) => ({ v, to }));
    const key = JSON.stringify(played);
    if (sent.current === key) return;
    sent.current = key;
    let fired = false;
    const timer = window.setTimeout(() => { fired = true; onSolved(played); }, EXIT_MS);
    // Interrupted before sending (a drag, a restart): allow the same moves again
    return () => { window.clearTimeout(timer); if (!fired) sent.current = ""; };
  }, [solved, busy, drag, moves, onSolved]);

  /** Slide vehicle v to `to`; a second slide of the same vehicle is still one move */
  function play(v: number, to: number) {
    setMoves((prev) => {
      const last = prev[prev.length - 1];
      if (last?.v === v) return to === last.from ? prev.slice(0, -1) : [...prev.slice(0, -1), { ...last, to }];
      return [...prev, { v, to, from: replay(puzzle, prev)[v] }];
    });
  }

  function restart() {
    devTimers.current.forEach((id) => window.clearTimeout(id));
    sent.current = "";
    setDrag(null);
    setMoves([]);
  }

  function startDrag(e: ReactPointerEvent<HTMLButtonElement>, i: number) {
    if (locked || drag || (e.pointerType === "mouse" && e.button !== 0)) return;
    const board = boardRef.current?.getBoundingClientRect();
    if (!board) return;
    const h = puzzle.vehicles[i].dir === "h";
    const [lo, hi] = span(puzzle, pos, i);
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({
      v: i, pointerId: e.pointerId, start: h ? e.clientX : e.clientY, from: pos[i],
      min: lo - pos[i], max: hi - pos[i], cell: board.width / puzzle.size, px: 0, moving: false,
    });
  }

  function moveDrag(e: ReactPointerEvent<HTMLButtonElement>) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const h = puzzle.vehicles[drag.v].dir === "h";
    const delta = (h ? e.clientX : e.clientY) - drag.start;
    const moving = drag.moving || Math.abs(delta) > DRAG_START;
    const px = Math.max(drag.min * drag.cell, Math.min(drag.max * drag.cell, delta));
    setDrag({ ...drag, px: moving ? px : 0, moving });
  }

  function endDrag(e: ReactPointerEvent<HTMLButtonElement>) {
    if (!drag || e.pointerId !== drag.pointerId) return;
    setDrag(null);
    const to = drag.from + Math.round(drag.px / drag.cell);
    if (drag.moving && to !== drag.from) play(drag.v, to);
  }

  function onKey(e: ReactKeyboardEvent<HTMLButtonElement>, i: number) {
    if (locked) return;
    const h = puzzle.vehicles[i].dir === "h";
    const step = { ArrowLeft: h ? -1 : 0, ArrowRight: h ? 1 : 0, ArrowUp: h ? 0 : -1, ArrowDown: h ? 0 : 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const [lo, hi] = span(puzzle, pos, i);
    const to = pos[i] + step;
    if (to >= lo && to <= hi) play(i, to);
  }

  function devPlay() {
    if (!devPath) return;
    restart();
    devTimers.current = devPath.map((m, k) => window.setTimeout(() => play(m.v, m.to), 200 * (k + 1)));
  }

  const count = moves.length;
  const hint = rejected && !busy ? t.rejected : solved ? (busy ? t.checking : t.out) : t.hint;

  return <div className={styles.game}>
    <div className={styles.plates}>
      <div className={styles.plate}>
        <span className={styles.plateLabel}>{mn.mini.elapsed}</span>
        {timer}
      </div>
      <div className={styles.plate} data-over={count > puzzle.shortest ? "" : undefined}>
        <span className={styles.plateLabel}>{t.moves}</span>
        <strong className={styles.plateNum} aria-live="polite">{count}</strong>
        <span className={styles.plateSub}>{t.best(puzzle.shortest)}</span>
      </div>
    </div>
    <ParkingLot puzzle={puzzle} pos={pos} boardRef={boardRef} out={solved}
      drag={drag?.moving ? { v: drag.v, px: drag.px } : null}
      vehicleProps={locked ? undefined : (i) => ({
        onPointerDown: (e) => startDrag(e, i),
        onPointerMove: moveDrag,
        onPointerUp: endDrag,
        onPointerCancel: () => setDrag(null),
        onKeyDown: (e) => onKey(e, i),
        "aria-keyshortcuts": "ArrowLeft ArrowRight ArrowUp ArrowDown",
      })} />
    <p className={styles.hint} role="status" data-warn={rejected && !busy ? "" : undefined}>{hint}</p>
    <button type="button" className={portal.secondary} disabled={busy || !count} onClick={restart}>{t.restart}</button>
    {devPath && <button type="button" className={portal.secondary} disabled={busy} onClick={devPlay}>{t.devPlay}</button>}
  </div>;
}
