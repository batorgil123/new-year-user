"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ButtonHTMLAttributes, CSSProperties, PointerEvent as ReactPointerEvent, Ref } from "react";
import type { DominoPlacement, DominoPuzzle, DominoRule } from "@/lib/games";
import { mn } from "@/locales/mn";
import portal from "@/components/portal/new-year.module.css";
import styles from "./dominoes.module.css";

const t = mn.dominoes;
/** Where the second half sits: right, down, left, up */
const DIRS: [number, number][] = [[0, 1], [1, 0], [0, -1], [-1, 0]];
type Spot = { a: number; b: number } | null;
/** Pointer travel (px) that turns a tap into a drag */
const DRAG_START = 6;
const GAP = 5;
/** A tray domino's long side, as a share of its square slot (see .trayItem) */
const TRAY_LONG = 0.9;

export function ruleLabel(rule: DominoRule) {
  switch (rule.kind) {
    case "sum": return String(rule.n);
    case "equal": return "=";
    case "different": return "≠";
    case "more": return `>${rule.n}`;
    case "less": return `<${rule.n}`;
  }
}

function ruleHolds(rule: DominoRule, values: number[]) {
  const sum = values.reduce((s, v) => s + v, 0);
  switch (rule.kind) {
    case "sum": return sum === rule.n;
    case "equal": return values.every((v) => v === values[0]);
    case "different": return new Set(values).size === values.length;
    case "more": return sum > rule.n;
    case "less": return sum < rule.n;
  }
}

// Pip positions on a 3×3 grid
const PIPS: Record<number, [number, number][]> = {
  0: [], 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]],
  4: [[0, 0], [0, 2], [2, 0], [2, 2]], 5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]],
  6: [[0, 0], [1, 0], [2, 0], [0, 2], [1, 2], [2, 2]],
};

function Half({ n }: { n: number }) {
  return <svg viewBox="0 0 30 30" className={styles.half} aria-hidden="true">
    {PIPS[n].map(([r, c], i) => <circle key={i} cx={7 + c * 8} cy={7 + r * 8} r={3.1} />)}
  </svg>;
}

export function DominoFace({ pair, dir = 0 }: { pair: [number, number]; dir?: number }) {
  return <span className={styles.face} data-dir={dir}><Half n={pair[0]} /><Half n={pair[1]} /></span>;
}

const dirOf = (cells: DominoPuzzle["cells"], a: number, b: number) =>
  DIRS.findIndex(([dr, dc]) => cells[a][0] + dr === cells[b][0] && cells[a][1] + dc === cells[b][1]);

/** The board on its own; also used read-only for the example and the results. */
export function DominoBoard({ puzzle, spots, failing, onCell, selected, drop, lifted, shake, placedProps, boardRef }: {
  puzzle: DominoPuzzle; spots: Spot[]; failing?: Set<number>; selected?: number | null;
  onCell?: (cell: number) => void;
  /** Cells under a domino being dragged, and whether it fits there */
  drop?: { cells: number[]; ok: boolean } | null;
  /** The placed domino currently being dragged */
  lifted?: number | null;
  /** A placed domino that could not turn: shakes (n alternates so the next one shakes again) */
  shake?: { d: number; n: number } | null;
  placedProps?: (d: number) => ButtonHTMLAttributes<HTMLButtonElement>;
  boardRef?: Ref<HTMLDivElement>;
}) {
  const regionOf = useMemo(() => {
    const of = new Array<number>(puzzle.cells.length).fill(-1);
    puzzle.regions.forEach((r, i) => r.cells.forEach((c) => (of[c] = i)));
    return of;
  }, [puzzle]);
  const values = useMemo(() => {
    const v = new Array<number | null>(puzzle.cells.length).fill(null);
    spots.forEach((s, d) => { if (s && d !== lifted) [v[s.a], v[s.b]] = puzzle.dominoes[d]; });
    return v;
  }, [puzzle, spots, lifted]);
  const regionState = puzzle.regions.map((r) => {
    const filled = r.cells.map((c) => values[c]);
    if (filled.some((v) => v === null)) return undefined;
    return ruleHolds(r.rule, filled as number[]) ? "ok" : "bad";
  });
  const interactive = Boolean(onCell || placedProps);

  return <div ref={boardRef} className={styles.board} style={{ gridTemplateColumns: `repeat(${puzzle.cols}, var(--cell))`, gridTemplateRows: `repeat(${puzzle.rows}, var(--cell))` }}>
    {puzzle.cells.map(([r, c], i) => {
      const ri = regionOf[i];
      const region = ri >= 0 ? puzzle.regions[ri] : null;
      const showBadge = region && region.cells[0] === i;
      const state = ri >= 0 ? (failing?.has(ri) ? "bad" : regionState[ri]) : undefined;
      return <button key={i} type="button" className={styles.cell} style={{ gridRow: r + 1, gridColumn: c + 1 }}
        data-cell={i} data-tone={ri >= 0 ? ri % 7 : undefined} data-state={state}
        data-drop={drop?.cells.includes(i) ? (drop.ok ? "ok" : "bad") : undefined}
        disabled={!onCell} tabIndex={interactive && selected == null ? -1 : undefined}
        onClick={() => onCell?.(i)} aria-label={`${t.cell(r, c)}${region ? `, ${ruleLabel(region.rule)}` : ""}`}>
        {showBadge && <span className={styles.badge} data-state={state}>{ruleLabel(region.rule)}{state === "ok" && " ✓"}</span>}
      </button>;
    })}
    {spots.map((s, d) => {
      if (!s) return null;
      const [ra, ca] = puzzle.cells[s.a];
      const [rb, cb] = puzzle.cells[s.b];
      const dir = dirOf(puzzle.cells, s.a, s.b);
      return <button key={`d${d}`} type="button" className={styles.placed} disabled={!placedProps}
        data-selected={selected === d ? "" : undefined} data-lifted={lifted === d ? "" : undefined}
        data-shake={shake?.d === d ? shake.n % 2 : undefined}
        style={{ gridRow: `${Math.min(ra, rb) + 1} / span ${ra === rb ? 1 : 2}`, gridColumn: `${Math.min(ca, cb) + 1} / span ${ca === cb ? 1 : 2}` }}
        aria-label={t.domino(...puzzle.dominoes[d])} {...placedProps?.(d)}>
        <DominoFace pair={puzzle.dominoes[d]} dir={dir} />
      </button>;
    })}
  </div>;
}

/** A drag in progress; kept in a ref, so a pointermove never re-renders React */
type Drag = {
  d: number;
  /** Cells it came from, or null for the tray */
  from: Spot;
  dir: number;
  /** Which half the finger holds (0 = pair[0]) */
  grab: 0 | 1;
  pointerId: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  moving: boolean;
  /** The lifted copy's size and where the held half sits in it */
  w: number; h: number; offX: number; offY: number;
  /** The game box, for positions inside it */
  left: number; top: number;
  /** Key of the cells it would land on, so React hears only about a change */
  over: string;
};

/** What React renders for a lifted domino; its position is then moved directly */
type Lift = { d: number; dir: number; w: number; h: number; start: string };

/** The lift and the snap: short, so a drop feels instant */
const LIFT = 1.06;
const SNAP_MS = 120;
const at3d = (x: number, y: number, s = LIFT) => `translate3d(${x}px, ${y}px, 0) scale(${s})`;

/**
 * Interactive game. Everything is local and instant; the server only checks the final
 * placement. The tray is a fixed grid of square slots, one per domino, so nothing ever
 * reflows: a tap turns a domino 90° in its slot, and a slot stays as an empty placeholder
 * while its domino is out. A dragged domino lifts and follows the finger 1:1; it snaps into
 * the cells on the board, or eases back to where it came from. A tap on a placed domino
 * turns it in place when there is room, otherwise it shakes.
 * Keyboard: Enter picks a tray domino and then a cell, R turns, Delete sends a placed one back.
 * Auto-submits when every rule holds.
 */
export default function Dominoes({ puzzle, storageKey, devSolution, busy, serverFailing, onSolved }: {
  puzzle: DominoPuzzle; storageKey: string; devSolution?: DominoPlacement[]; busy: boolean;
  serverFailing?: number[]; onSolved: (placements: DominoPlacement[]) => void;
}) {
  const empty = () => puzzle.dominoes.map(() => null as Spot);
  const [spots, setSpots] = useState<Spot[]>(() => {
    // A refresh keeps the board; the server timer kept running anyway
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? "null") as Spot[] | null;
      if (Array.isArray(saved) && saved.length === puzzle.dominoes.length) return saved;
    } catch { /* storage closed */ }
    return empty();
  });
  /** Quarter turns of each tray domino; only ever grows, so a turn always animates clockwise */
  const [turns, setTurns] = useState<number[]>(() => puzzle.dominoes.map(() => 0));
  const [selected, setSelected] = useState<number | null>(null);
  const [lift, setLift] = useState<Lift | null>(null);
  const [target, setTarget] = useState<{ cells: number[]; ok: boolean } | null>(null);
  const [shake, setShake] = useState<{ d: number; n: number } | null>(null);
  const [note, setNote] = useState("");
  const drag = useRef<Drag | null>(null);
  /** A drop easing into place; a new touch lands it at once */
  const settling = useRef<(() => void) | null>(null);
  const frame = useRef(0);
  const sent = useRef("");
  const gameRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(spots)); } catch { /* storage closed */ }
  }, [spots, storageKey]);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const at = useMemo(() => new Map(puzzle.cells.map(([r, c], i) => [r * 100 + c, i])), [puzzle]);
  const occupant = new Array<number | null>(puzzle.cells.length).fill(null);
  spots.forEach((s, d) => { if (s) { occupant[s.a] = d; occupant[s.b] = d; } });

  const complete = spots.every(Boolean);
  const allHold = complete && puzzle.regions.every((r) => ruleHolds(r.rule, r.cells.map((c) => {
    const d = occupant[c]!;
    return puzzle.dominoes[d][spots[d]!.a === c ? 0 : 1];
  })));

  useEffect(() => {
    if (!allHold || busy || lift) return;
    const placements = spots.map((s, d) => ({ domino: d, ...s! }));
    const key = JSON.stringify(placements);
    if (sent.current === key) return;
    sent.current = key;
    onSolved(placements);
  }, [allHold, busy, lift, spots, onSolved]);

  /** Partner cell of `cell` in direction `dir`, if it exists and is free for domino `d` */
  function partner(cell: number, dir: number, d: number) {
    const [r, c] = puzzle.cells[cell];
    const p = at.get((r + DIRS[dir][0]) * 100 + c + DIRS[dir][1]);
    if (p === undefined) return undefined;
    const o = occupant[p];
    return o === null || o === d ? p : undefined;
  }
  const freeFor = (cell: number, d: number) => occupant[cell] === null || occupant[cell] === d;

  /** Board geometry, measured from the first cell, so it follows the CSS --cell size */
  function geometry() {
    const first = boardRef.current?.querySelector<HTMLElement>("[data-cell='0']");
    if (!first) return null;
    const box = first.getBoundingClientRect();
    const [r0, c0] = puzzle.cells[0];
    const step = box.width + GAP;
    return { size: box.width, step, left: box.left - c0 * step, top: box.top - r0 * step };
  }

  /** Where a drag would land: the held half goes on the cell under the pointer */
  function landing(g: Drag) {
    const geo = geometry();
    if (!geo) return null;
    const c = Math.floor((g.x - geo.left + GAP / 2) / geo.step);
    const r = Math.floor((g.y - geo.top + GAP / 2) / geo.step);
    const held = at.get(r * 100 + c);
    if (held === undefined) return null;
    const [dr, dc] = DIRS[g.dir];
    const sign = g.grab === 0 ? 1 : -1;
    const other = at.get((r + dr * sign) * 100 + c + dc * sign);
    const cells = other === undefined ? [held] : [held, other];
    const ok = other !== undefined && freeFor(held, g.d) && freeFor(other, g.d);
    return { cells, ok, a: g.grab === 0 ? held : other!, b: g.grab === 0 ? other! : held };
  }

  function place(d: number, a: number, b: number) {
    setSpots((prev) => prev.map((x, i) => (i === d ? { a, b } : x)));
  }

  /** Turn a domino 90°. In the tray it turns in its slot; on the board it pivots on one half. */
  function rotate(d: number) {
    setNote("");
    const s = spots[d];
    if (!s) { setTurns((prev) => prev.map((v, i) => (i === d ? v + 1 : v))); return; }
    const cur = Math.max(0, dirOf(puzzle.cells, s.a, s.b));
    for (const pivot of [s.a, s.b]) {
      const swung = pivot === s.a ? s.b : s.a;
      for (let k = 1; k < 4; k++) {
        const turn = (cur + k) % 4;
        const p = partner(pivot, turn, d);
        // The pivot half stays on its cell; the other half swings round (not back onto itself)
        if (p !== undefined && p !== swung) { if (pivot === s.a) place(d, pivot, p); else place(d, p, pivot); return; }
      }
    }
    setShake((prev) => ({ d, n: (prev?.n ?? 0) + 1 }));
  }

  /** Back to its own tray slot, lying the way it lay on the board */
  function sendBack(d: number) {
    const s = spots[d];
    if (s) {
      const dir = Math.max(0, dirOf(puzzle.cells, s.a, s.b));
      setTurns((prev) => prev.map((v, i) => (i === d ? v + ((dir - (v % 4) + 4) % 4) : v)));
    }
    setSpots((prev) => prev.map((x, i) => (i === d ? null : x)));
  }

  function startDrag(e: ReactPointerEvent<HTMLButtonElement>, d: number) {
    if (busy || (e.pointerType === "mouse" && e.button !== 0)) return;
    settling.current?.();
    if (drag.current) return;
    const s = spots[d];
    const dir = s ? Math.max(0, dirOf(puzzle.cells, s.a, s.b)) : turns[d] % 4;
    const box = e.currentTarget.getBoundingClientRect();
    const [dr, dc] = DIRS[dir];
    // Past the middle along the domino's axis means the second half
    const along = (e.clientX - (box.left + box.width / 2)) * dc + (e.clientY - (box.top + box.height / 2)) * dr;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      d, from: s, dir, grab: along > 0 ? 1 : 0, pointerId: e.pointerId,
      startX: e.clientX, startY: e.clientY, x: e.clientX, y: e.clientY, moving: false,
      w: 0, h: 0, offX: 0, offY: 0, left: 0, top: 0, over: "",
    };
  }

  /** Moves the lifted copy to the finger, once per frame */
  function paint() {
    frame.current = 0;
    const g = drag.current;
    const el = ghostRef.current;
    if (!g || !el) return;
    el.style.transform = at3d(g.x - g.left - g.offX, g.y - g.top - g.offY);
    const spot = landing(g);
    const over = spot ? `${spot.cells.join(",")}:${spot.ok}` : "";
    if (over !== g.over) { g.over = over; setTarget(spot && { cells: spot.cells, ok: spot.ok }); }
  }

  function moveDrag(e: ReactPointerEvent<HTMLButtonElement>) {
    const g = drag.current;
    if (!g || e.pointerId !== g.pointerId) return;
    g.x = e.clientX;
    g.y = e.clientY;
    if (!g.moving) {
      if (Math.hypot(g.x - g.startX, g.y - g.startY) <= DRAG_START) return;
      // Lift: a copy the size of a placed domino, the held half under the finger
      const geo = geometry();
      const box = gameRef.current?.getBoundingClientRect();
      if (!geo || !box) return;
      const [dr, dc] = DIRS[g.dir];
      g.w = (dc ? geo.size * 2 + GAP : geo.size) - 6;
      g.h = (dr ? geo.size * 2 + GAP : geo.size) - 6;
      const half = (Math.max(g.w, g.h) - Math.min(g.w, g.h)) / 2;
      const sign = g.grab === 0 ? -1 : 1;
      g.offX = g.w / 2 + sign * dc * half;
      g.offY = g.h / 2 + sign * dr * half;
      g.left = box.left;
      g.top = box.top;
      g.moving = true;
      setLift({ d: g.d, dir: g.dir, w: g.w, h: g.h, start: at3d(g.x - g.left - g.offX, g.y - g.top - g.offY) });
      setSelected(null);
      setNote("");
    }
    if (!frame.current) frame.current = requestAnimationFrame(paint);
  }

  /** Eases the lifted copy to a box (page coordinates) and then runs `land` */
  function settle(to: { x: number; y: number; scale: number }, land: () => void) {
    const g = drag.current!;
    const el = ghostRef.current;
    const finish = () => {
      if (settling.current !== finish) return;
      settling.current = null;
      drag.current = null;
      land();
      setLift(null);
      setTarget(null);
    };
    settling.current = finish;
    if (!el) { finish(); return; }
    el.style.transition = `transform ${SNAP_MS}ms cubic-bezier(0.2, 0.8, 0.2, 1)`;
    el.style.transform = at3d(to.x - g.left, to.y - g.top, to.scale);
    el.addEventListener("transitionend", finish, { once: true });
    window.setTimeout(finish, SNAP_MS + 60); // in case transitionend never comes
  }

  /** Top-left (page) of a domino lying on cells a and b, as a placed one sits */
  function cellsBox(a: number, b: number) {
    const ca = boardRef.current?.querySelector<HTMLElement>(`[data-cell='${a}']`)?.getBoundingClientRect();
    const cb = boardRef.current?.querySelector<HTMLElement>(`[data-cell='${b}']`)?.getBoundingClientRect();
    if (!ca || !cb) return null;
    return { x: Math.min(ca.left, cb.left) + 3, y: Math.min(ca.top, cb.top) + 3, scale: 1 };
  }

  /** Where the lifted copy goes to sit in its tray slot, shrunk to the tray size */
  function slotBox(d: number) {
    const g = drag.current!;
    const slot = gameRef.current?.querySelector<HTMLElement>(`[data-slot='${d}']`)?.getBoundingClientRect();
    if (!slot) return null;
    const scale = (slot.width * TRAY_LONG) / Math.max(g.w, g.h);
    return { x: slot.left + slot.width / 2 - g.w / 2, y: slot.top + slot.height / 2 - g.h / 2, scale };
  }

  function endDrag(e: ReactPointerEvent<HTMLButtonElement>, cancel = false) {
    const g = drag.current;
    if (!g || e.pointerId !== g.pointerId || settling.current) return;
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    if (!g.moving) { drag.current = null; if (!cancel) rotate(g.d); return; }
    g.x = e.clientX;
    g.y = e.clientY;
    const spot = cancel ? null : landing(g);
    if (spot?.ok) {
      const box = cellsBox(spot.a, spot.b);
      if (box) { settle(box, () => place(g.d, spot.a, spot.b)); return; }
    }
    // A placed domino let go on full cells goes back to its cells; off the board, to the tray
    if (spot && g.from) {
      setNote(t.noRoom);
      const box = cellsBox(g.from.a, g.from.b);
      if (box) { settle(box, () => {}); return; }
    }
    if (spot) setNote(t.noRoom);
    settle(slotBox(g.d) ?? { x: g.x, y: g.y, scale: 1 }, () => { if (g.from) sendBack(g.d); });
  }

  const dragHandlers = (d: number) => ({
    onPointerDown: (e: ReactPointerEvent<HTMLButtonElement>) => startDrag(e, d),
    onPointerMove: moveDrag,
    onPointerUp: (e: ReactPointerEvent<HTMLButtonElement>) => endDrag(e),
    onPointerCancel: (e: ReactPointerEvent<HTMLButtonElement>) => endDrag(e, true),
  });

  // Keyboard fallback: Enter on a tray domino picks it, then Enter on a cell places it
  function onCell(cell: number) {
    setNote("");
    if (selected === null) { setNote(t.pick); return; }
    for (let k = 0; k < 4; k++) {
      const turn = (turns[selected] + k) % 4;
      const p = freeFor(cell, selected) ? partner(cell, turn, selected) : undefined;
      if (p === undefined) continue;
      place(selected, cell, p);
      setSelected(null);
      return;
    }
    setNote(t.noRoom);
  }

  const failing = new Set(serverFailing ?? []);
  const hint = note || (complete && !allHold ? t.unmet : busy ? t.checking : selected === null ? t.pick : t.place);
  const out = (d: number) => !!spots[d] || lift?.d === d;

  return <div ref={gameRef} className={styles.game}>
    <DominoBoard puzzle={puzzle} spots={spots} failing={failing} boardRef={boardRef}
      onCell={busy ? undefined : onCell} selected={selected} shake={shake}
      drop={target}
      lifted={lift && spots[lift.d] ? lift.d : null}
      placedProps={busy ? undefined : (d) => ({
        ...dragHandlers(d),
        "aria-keyshortcuts": "R Delete",
        // Pointer taps are handled on pointerup; this is Enter / Space
        onClick: (e) => { if (e.detail === 0) rotate(d); },
        onKeyDown: (e) => {
          if (e.key === "r" || e.key === "R") rotate(d);
          if (e.key === "Delete" || e.key === "Backspace") sendBack(d);
        },
      })} />
    <p className={styles.hint} role="status" data-warn={note === t.noRoom || (complete && !allHold) ? "" : undefined}>{hint}</p>
    <div className={styles.trayHead}>
      <span className={portal.kicker}>{t.tray}</span>
      <button type="button" className={styles.tool} disabled={!spots.some(Boolean) || busy}
        onClick={() => { puzzle.dominoes.forEach((_, d) => { if (spots[d]) sendBack(d); }); setSelected(null); setNote(""); }}>{t.clear}</button>
    </div>
    {/* One square slot per domino, always in the same place: nothing moves when one turns or leaves */}
    <div className={styles.tray}>
      {puzzle.dominoes.map((pair, d) => <div key={d} className={styles.slot} data-slot={d} data-empty={out(d) ? "" : undefined}>
        {!spots[d] && <button type="button" className={styles.trayItem} data-selected={selected === d ? "" : undefined}
          data-lifted={lift?.d === d ? "" : undefined} data-domino={d} data-turn={turns[d] % 4}
          style={{ "--turns": turns[d] } as CSSProperties}
          aria-pressed={selected === d} aria-label={t.domino(...pair)} aria-keyshortcuts="R" disabled={busy}
          {...dragHandlers(d)}
          onClick={(e) => { if (e.detail === 0) { setSelected(selected === d ? null : d); setNote(""); } }}
          onKeyDown={(e) => { if (e.key === "r" || e.key === "R") rotate(d); }}>
          <DominoFace pair={pair} />
        </button>}
      </div>)}
    </div>
    {lift && <span ref={ghostRef} className={styles.ghost} aria-hidden="true"
      style={{ width: lift.w, height: lift.h, transform: lift.start }}>
      <DominoFace pair={puzzle.dominoes[lift.d]} dir={lift.dir} />
    </span>}
    {devSolution && <button type="button" className={portal.secondary} disabled={busy}
      onClick={() => { setSpots(puzzle.dominoes.map((_, d) => { const p = devSolution.find((x) => x.domino === d); return p ? { a: p.a, b: p.b } : null; })); setSelected(null); }}>
      {mn.mini.devFill}
    </button>}
  </div>;
}
