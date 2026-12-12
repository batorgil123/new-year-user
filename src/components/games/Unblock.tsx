"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { HTMLAttributes, KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent, ReactNode, Ref } from "react";
import type { UnblockMove, UnblockPuzzle, UnblockVehicle } from "@/lib/games";
import { mn } from "@/locales/mn";
import portal from "@/components/portal/new-year.module.css";
import styles from "./unblock.module.css";

const t = mn.unblock;
/** Lets the red car drive out through the gate before the result arrives */
const EXIT_MS = 450;

/** A played move; `from` (where the car was) lets a saved log be checked on reload */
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
export function ParkingLot({ puzzle, pos, out, vehicleProps, boardRef, demo, small }: {
  puzzle: UnblockPuzzle; pos: number[];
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
        const kind = i === 0 ? "red" : v.len === 3 ? "bus" : "car";
        const props = vehicleProps?.(i);
        const Tag = props ? "button" : "span";
        return <Tag key={i} type={props ? "button" : undefined} className={styles.vehicle}
          data-v={i} data-red={i === 0 ? "" : undefined}
          data-out={i === 0 && out ? "" : undefined}
          aria-label={t.vehicle(kind, h ? v.row : at, h ? at : v.col, v.dir)}
          style={{
            left: pct(h ? at : v.col), top: pct(h ? v.row : at),
            width: pct(h ? v.len : 1), height: pct(h ? 1 : v.len),
            // No transform here: Unblock moves the car directly (drag and snap), so a render never resets it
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

/** A drag in progress; kept in a ref, so a pointermove never re-renders React */
type Drag = {
  v: number; el: HTMLElement; pointerId: number; h: boolean;
  /** Pointer position along the car's axis that matches offset 0 (the car's own cell) */
  start: number;
  /** Cell it started in, and how far (in cells) it may go either way */
  from: number; min: number; max: number;
  /** Cell size in px, measured once */
  cell: number;
  /** Current offset in px, clamped between its blocking neighbours */
  px: number;
  moving: boolean;
};

/** A car's offset from its cell (px along its axis), and the snap easing it back to 0 */
type Shift = { px: number; from: number; t0: number; raf: number };

/** The snap onto a cell after letting go (also keyboard moves and «Дахин эхлэх») */
const SNAP_MS = 120;
const easeOut = (p: number) => 1 - (1 - p) ** 3;
const shiftOf = (h: boolean, px: number) => (px ? `translate3d(${h ? px : 0}px, ${h ? 0 : px}px, 0)` : "");
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Interactive game. Everything is local and instant: a car follows the finger 1:1 along
 * its own axis, snaps to the nearest cell when let go, and counts as a move only if it
 * ended in a different cell. The counter only goes up. The move log is sent once the red
 * car is out; the server replays it and counts the moves the same way.
 * Keyboard: arrow keys slide the focused vehicle one cell.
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
  const drag = useRef<Drag | null>(null);
  const frame = useRef(0);
  /** Every car's offset from its cell; written to the DOM directly, never through React */
  const shifts = useRef(new Map<number, Shift>());
  /** The positions on screen at the last render, to ease a car that changed cell */
  const shown = useRef<number[] | null>(null);
  const sent = useRef("");
  const boardRef = useRef<HTMLDivElement>(null);
  const devTimers = useRef<number[]>([]);

  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(moves)); } catch { /* storage closed */ }
  }, [moves, storageKey]);
  useEffect(() => {
    const all = shifts.current;
    return () => {
      devTimers.current.forEach((id) => window.clearTimeout(id));
      cancelAnimationFrame(frame.current);
      all.forEach((s) => cancelAnimationFrame(s.raf));
    };
  }, []);

  const pos = replay(puzzle, moves);
  const solved = pos[0] === puzzle.size - 2;

  const carEl = (i: number) => boardRef.current?.querySelector<HTMLElement>(`[data-v="${i}"]`) ?? null;
  const offsetOf = (i: number) => shifts.current.get(i)?.px ?? 0;

  /** Puts car i at `px` from its cell right now (stopping any snap) */
  function hold(i: number, px: number) {
    const s = shifts.current.get(i);
    if (s) cancelAnimationFrame(s.raf);
    shifts.current.set(i, { px, from: px, t0: 0, raf: 0 });
    const el = carEl(i);
    if (el) el.style.transform = shiftOf(puzzle.vehicles[i].dir === "h", px);
  }

  /** Eases car i from `px` onto its cell in SNAP_MS, frame by frame (instant with reduced motion) */
  function snap(i: number, px: number) {
    hold(i, px);
    if (!px || reducedMotion()) { hold(i, 0); return; }
    const s = shifts.current.get(i)!;
    s.t0 = performance.now();
    const step = (t: number) => {
      const p = Math.min(1, Math.max(0, (t - s.t0) / SNAP_MS));
      s.px = s.from * (1 - easeOut(p));
      const el = carEl(i);
      if (el) el.style.transform = p < 1 ? shiftOf(puzzle.vehicles[i].dir === "h", s.px) : "";
      if (p < 1) s.raf = requestAnimationFrame(step);
      else { s.px = 0; s.raf = 0; }
    };
    s.raf = requestAnimationFrame(step);
  }

  // A car that changed cell (a drag let go, a key, «Дахин эхлэх») is moved by React's left/top;
  // before the browser paints, its offset is changed by the same amount the other way, so it
  // stays exactly where it was on screen, then eases onto its new cell.
  useLayoutEffect(() => {
    const was = shown.current;
    shown.current = pos;
    const board = boardRef.current;
    if (!was || !board) return;
    const cell = board.getBoundingClientRect().width / puzzle.size;
    pos.forEach((p, i) => {
      if (was[i] === p || drag.current?.v === i) return;
      snap(i, offsetOf(i) + (was[i] - p) * cell);
    });
  });

  useEffect(() => {
    if (!solved || busy) return;
    const played = moves.map(({ v, to }) => ({ v, to }));
    const key = JSON.stringify(played);
    if (sent.current === key) return;
    sent.current = key;
    let fired = false;
    // Let the red car drive out through the gate first
    const wait = window.setTimeout(() => { fired = true; onSolved(played); }, EXIT_MS);
    // Interrupted before sending (a restart): allow the same moves again
    return () => { window.clearTimeout(wait); if (!fired) sent.current = ""; };
  }, [solved, busy, moves, onSolved]);

  /** One move: vehicle v let go in cell `to` (never merged, never taken back) */
  function play(v: number, to: number) {
    setMoves((prev) => [...prev, { v, to, from: replay(puzzle, prev)[v] }]);
  }

  function restart() {
    devTimers.current.forEach((id) => window.clearTimeout(id));
    sent.current = "";
    setMoves([]);
  }

  function startDrag(e: ReactPointerEvent<HTMLButtonElement>, i: number) {
    if (solved || drag.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    const board = boardRef.current?.getBoundingClientRect();
    if (!board) return;
    const el = e.currentTarget;
    const h = puzzle.vehicles[i].dir === "h";
    const [lo, hi] = span(puzzle, pos, i);
    el.setPointerCapture(e.pointerId);
    // Caught while still snapping: it stops right there, under the finger, and goes on from there
    const px = offsetOf(i);
    hold(i, px);
    drag.current = {
      v: i, el, pointerId: e.pointerId, h, start: (h ? e.clientX : e.clientY) - px,
      from: pos[i], min: lo - pos[i], max: hi - pos[i], cell: board.width / puzzle.size, px, moving: false,
    };
  }

  function moveDrag(e: ReactPointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointerId) return;
    // Only the car's own axis counts
    const delta = (d.h ? e.clientX : e.clientY) - d.start;
    // No dead zone: a tap does nothing here, so the car moves from the first pixel
    if (!d.moving && delta === d.px) return;
    if (!d.moving) { d.moving = true; d.el.dataset.drag = ""; }
    d.px = Math.max(d.min * d.cell, Math.min(d.max * d.cell, delta));
    // At most one style write per frame, however many pointer events arrive
    if (!frame.current) {
      frame.current = requestAnimationFrame(() => {
        frame.current = 0;
        const now = drag.current;
        if (now) hold(now.v, now.px);
      });
    }
  }

  function endDrag(e: ReactPointerEvent<HTMLButtonElement>) {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointerId) return;
    drag.current = null;
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    delete d.el.dataset.drag;
    // The last finger position, even if its frame hadn't been drawn yet
    hold(d.v, d.px);
    // Let go between cells: it goes to the nearest one. A cancelled touch counts too: the car
    // is never pulled back to where it started.
    const steps = Math.round(d.px / d.cell);
    if (steps) play(d.v, d.from + steps); // the layout effect eases it onto the new cell
    else snap(d.v, d.px);
  }

  function onKey(e: ReactKeyboardEvent<HTMLButtonElement>, i: number) {
    if (solved) return;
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
        <strong className={styles.plateNum} aria-live="polite" data-moves={count}>{count}</strong>
        <span className={styles.plateSub}>{t.best(puzzle.shortest)}</span>
      </div>
    </div>
    <ParkingLot puzzle={puzzle} pos={pos} boardRef={boardRef} out={solved}
      vehicleProps={solved ? undefined : (i) => ({
        onPointerDown: (e) => startDrag(e, i),
        onPointerMove: moveDrag,
        onPointerUp: (e) => endDrag(e),
        onPointerCancel: endDrag,
        onLostPointerCapture: endDrag,
        onKeyDown: (e) => onKey(e, i),
        "aria-keyshortcuts": "ArrowLeft ArrowRight ArrowUp ArrowDown",
      })} />
    <p className={styles.hint} role="status" data-warn={rejected && !busy ? "" : undefined}>{hint}</p>
    <button type="button" className={portal.secondary} disabled={busy || !count || solved} onClick={restart}>{t.restart}</button>
    {devPath && <button type="button" className={portal.secondary} disabled={busy || solved} onClick={devPlay}>{t.devPlay}</button>}
  </div>;
}
