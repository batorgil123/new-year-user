"use client";

import { useEffect, useRef, useState } from "react";
import PixelIcon from "@/components/city/PixelIcon";
import type { MemoryData, MemoryProgress, MiniState } from "@/lib/games";
import { mn } from "@/locales/mn";
import portal from "@/components/portal/new-year.module.css";
import MemoryIcon from "./MemoryIcon";
import styles from "./memory.module.css";

const t = mn.memory;
/** How long a missed pair stays face up */
const MISS_MS = 1100;

/** The card grid. `up` says which faces to show; everything else lies face down. */
export function MemoryBoard({ data, faces, up, matched, pending = [], small, onFlip }: {
  data: MemoryData;
  faces: Record<number, string>;
  up: (card: number) => boolean;
  matched: number[];
  /** Tapped, waiting for the server */
  pending?: number[];
  small?: boolean;
  onFlip?: (card: number) => void;
}) {
  return <div className={styles.grid} data-small={small || undefined}
    style={{ gridTemplateColumns: `repeat(${data.cols}, minmax(0, 1fr))` }}>
    {Array.from({ length: data.rows * data.cols }, (_, i) => {
      const face = up(i) ? faces[i] : undefined;
      const done = matched.includes(i);
      return <button key={i} type="button" className={styles.card}
        data-up={face ? "" : undefined} data-matched={done || undefined} data-pending={pending.includes(i) || undefined}
        aria-label={face ? t.icons[face] ?? face : t.back(i + 1)}
        disabled={!onFlip || !!face} onClick={() => onFlip?.(i)}>
        <span className={styles.inner}>
          <span className={styles.back}><PixelIcon name="snow" size={small ? 16 : 22} /></span>
          <span className={styles.face}>{face && <MemoryIcon name={face} size={small ? 30 : 46} />}</span>
        </span>
      </button>;
    })}
  </div>;
}

/** Two matching cards, for the how-to screen. */
export function MemoryExample() {
  return <div className={styles.example}>
    {[0, 1].map((i) => <span key={i} className={styles.card} data-up="" data-matched="">
      <span className={styles.inner}><span className={styles.face}><MemoryIcon name="tree" size={40} /></span></span>
    </span>)}
  </div>;
}

type Miss = { id: number; cards: [number, number]; faces: Record<number, string> };
const missFrom = (p: MemoryProgress, id: number): Miss | null => (p.last
  ? { id, cards: p.last, faces: { [p.last[0]]: p.faces[p.last[0]], [p.last[1]]: p.faces[p.last[1]] } }
  : null);

export default function Memory({ data, progress, devLayout, onFlip }: {
  data: MemoryData;
  progress: MemoryProgress;
  /** Developer mode "show answer" only */
  devLayout?: string[];
  onFlip: (card: number) => Promise<MiniState | null>;
}) {
  // Taps wait their turn: a quick second tap must not be lost while the first is checked
  const [pending, setPending] = useState<number[]>([]);
  const queue = useRef<number[]>([]);
  const [note, setNote] = useState("");
  // A missed pair stays face up for a moment, even while the next card is already turning
  const [miss, setMiss] = useState<Miss | null>(() => missFrom(progress, 0));

  useEffect(() => {
    if (!miss) return;
    const timer = window.setTimeout(() => setMiss((m) => (m?.id === miss.id ? null : m)), MISS_MS);
    return () => window.clearTimeout(timer);
  }, [miss]);

  const faces = { ...progress.faces, ...miss?.faces };
  const up = (i: number) => progress.matched.includes(i) || progress.open === i || !!miss?.cards.includes(i);

  async function flip(card: number) {
    if (queue.current.includes(card)) return;
    queue.current.push(card);
    setPending([...queue.current]);
    if (queue.current.length > 1) return;
    while (queue.current.length) {
      const s = await onFlip(queue.current[0]);
      queue.current.shift();
      setPending([...queue.current]);
      const outcome = s?.move?.outcome;
      setNote(outcome === "match" ? t.match : outcome === "miss" ? t.miss : "");
      if (outcome === "miss" && s?.progress) setMiss(missFrom(s.progress as MemoryProgress, Date.now()));
      // Game over, or the server said no: drop whatever else was tapped
      if (!s || s.phase !== "playing") queue.current = [];
    }
  }

  async function devPlay() {
    if (!devLayout) return;
    const left = devLayout.map((_, i) => i).filter((i) => !progress.matched.includes(i));
    const icons = [...new Set(left.map((i) => devLayout[i]))];
    for (const icon of icons) {
      for (const i of left.filter((c) => devLayout[c] === icon)) {
        const s = await onFlip(i);
        if (!s || s.phase === "done") return;
      }
    }
  }

  const found = progress.matched.length / 2;
  return <div className={styles.game}>
    <MemoryBoard data={data} faces={faces} up={up} matched={progress.matched} pending={pending}
      onFlip={(i) => void flip(i)} />
    <p className={styles.note} role="status" aria-live="polite">
      <span>{note || (progress.open === null ? t.pick : t.second)}</span>
      <strong>{t.pairs(found, progress.pairs)}</strong>
    </p>
    {devLayout && <button type="button" className={portal.secondary} onClick={() => void devPlay()}>{t.devPlay}</button>}
  </div>;
}
