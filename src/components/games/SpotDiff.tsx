"use client";

import { useEffect, useRef, useState } from "react";
import {
  miniImage, type MiniState, type SpotCircle, type SpotDiffData, type SpotDiffProgress,
} from "@/lib/games";
import { mn } from "@/locales/mn";
import portal from "@/components/portal/new-year.module.css";
import MemoryIcon from "./MemoryIcon";
import styles from "./spotdiff.module.css";

const t = mn.spotdiff;
type Tap = { x: number; y: number };

/** The two pictures, fetched with the player's token: the server sends them only after start. */
function usePictures(token: string) {
  const [urls, setUrls] = useState<{ a: string; b: string } | null>(null);
  useEffect(() => {
    let live = true;
    let made: string[] = [];
    Promise.all([miniImage(token, "a"), miniImage(token, "b")]).then(([a, b]) => {
      made = [a, b];
      if (live) setUrls({ a, b });
      else made.forEach((u) => URL.revokeObjectURL(u));
    }).catch(() => { /* the board keeps its loading state; "retry" reloads */ });
    return () => { live = false; made.forEach((u) => URL.revokeObjectURL(u)); };
  }, [token]);
  return urls;
}

const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** One picture with its circles. Circles are round: their radius is a fraction of the width. */
export function SpotPicture({ src, data, label, found, missed = [], flash, onTap }: {
  src?: string;
  data: SpotDiffData;
  label: string;
  found: SpotCircle[];
  missed?: SpotCircle[];
  flash?: Tap & { id: number } | null;
  onTap?: (tap: Tap) => void;
}) {
  const aspect = data.w / data.h;
  const ring = (c: SpotCircle, i: number, kind?: "missed") => <span key={`${kind}${i}`} className={styles.circle}
    data-missed={kind ? "" : undefined}
    style={{ left: `${(c.x - c.r) * 100}%`, top: `${(c.y - c.r * aspect) * 100}%`, width: `${c.r * 200}%` }} />;
  return <div className={styles.picture} style={{ aspectRatio: `${data.w} / ${data.h}` }}>
    {src ? <img src={src} alt={label} draggable={false} /> : <span className={styles.loading}>{t.loading}</span>}
    {onTap && src && <button type="button" className={styles.hit} aria-label={`${label}. ${t.tapHint}`}
      onClick={(e) => {
        // Keyboard "clicks" have no position; the game needs a point on the picture
        if (!e.detail) return;
        const r = e.currentTarget.getBoundingClientRect();
        onTap({ x: clamp((e.clientX - r.left) / r.width), y: clamp((e.clientY - r.top) / r.height) });
      }} />}
    {found.map((c, i) => ring(c, i))}
    {missed.map((c, i) => ring(c, i, "missed"))}
    {flash && <span key={flash.id} className={styles.flash} style={{ left: `${flash.x * 100}%`, top: `${flash.y * 100}%` }} />}
  </div>;
}

/** How-to example: one picture element differs between the two rows. */
export function SpotExample() {
  const row = (icons: string[], circled?: number) => <div className={styles.exampleRow}>
    {icons.map((name, i) => <span key={i} className={styles.exampleCell}>
      <MemoryIcon name={name} size={36} />
      {i === circled && <span className={styles.exampleRing} />}
    </span>)}
  </div>;
  return <div className={styles.example}>
    {row(["tree", "gift", "snowman"])}
    {row(["tree", "cake", "snowman"], 1)}
  </div>;
}

/** Results: the lower picture with every circle, found in gold and missed in red. */
export function SpotResult({ token, data, progress }: { token: string; data: SpotDiffData; progress: SpotDiffProgress }) {
  const pictures = usePictures(token);
  return <div className={styles.result}>
    <SpotPicture src={pictures?.b} data={data} label={t.lower} found={progress.found} missed={progress.missed} />
    {!!progress.missed?.length && <p className={styles.legend}>{t.legend}</p>}
  </div>;
}

export default function SpotDiff({ token, data, progress, devSpots, onTap }: {
  token: string;
  data: SpotDiffData;
  progress: SpotDiffProgress;
  /** Developer mode "show answer" only */
  devSpots?: (SpotCircle & { id: string })[];
  onTap: (move: Tap | { giveUp: true }) => Promise<MiniState | null>;
}) {
  const pictures = usePictures(token);
  const [note, setNote] = useState("");
  const [flash, setFlash] = useState<Tap & { id: number } | null>(null);
  const [confirming, setConfirming] = useState(false);
  // The lock comes from the server; the countdown is only for show
  const [lockEnd, setLockEnd] = useState(() => (progress.lockMs > 0 ? Date.now() + progress.lockMs : 0));
  const [left, setLeft] = useState(() => Math.ceil(progress.lockMs / 1000));
  const busy = useRef(false);

  useEffect(() => {
    if (!lockEnd) return;
    const timer = window.setInterval(() => {
      const s = Math.max(0, Math.ceil((lockEnd - Date.now()) / 1000));
      setLeft(s);
      if (!s) setLockEnd(0);
    }, 250);
    return () => window.clearInterval(timer);
  }, [lockEnd]);

  async function tap(p: Tap) {
    if (busy.current || left > 0) return;
    busy.current = true;
    const s = await onTap(p);
    busy.current = false;
    const outcome = s?.move?.outcome;
    const lockMs = (s?.progress as SpotDiffProgress | undefined)?.lockMs ?? 0;
    if (lockMs > 0) { setLockEnd(Date.now() + lockMs); setLeft(Math.ceil(lockMs / 1000)); }
    setNote(outcome === "found" ? t.hit : outcome === "repeat" ? t.repeat : outcome === "miss" ? t.miss : "");
    if (outcome === "miss" || outcome === "lock") setFlash({ ...p, id: Date.now() });
  }

  async function devPlay() {
    const done = (s: SpotCircle) => progress.found.some((f) => f.x === s.x && f.y === s.y);
    for (const s of (devSpots ?? []).filter((d) => !done(d))) {
      const r = await onTap({ x: s.x, y: s.y });
      if (!r || r.phase !== "playing") return;
    }
  }

  const shared = { data, found: progress.found, flash, onTap: (p: Tap) => void tap(p) };
  return <div className={styles.game}>
    <div className={styles.pictures}>
      <SpotPicture src={pictures?.a} label={t.upper} {...shared} />
      <SpotPicture src={pictures?.b} label={t.lower} {...shared} />
      {left > 0 && <div className={styles.lock} role="status">
        <span>{t.locked}</span>
        <strong>{left}</strong>
        <span>{t.wait}</span>
      </div>}
    </div>
    <p className={styles.note} role="status" aria-live="polite">
      <span>{note || t.tapHint}</span>
      <strong>{t.found(progress.found.length, progress.total)}</strong>
    </p>
    {confirming
      ? <div className={styles.confirm}>
        <p>{t.giveUpAsk}</p>
        <button type="button" className={portal.primary} onClick={() => void onTap({ giveUp: true })}>{t.giveUpYes}</button>
        <button type="button" className={portal.secondary} onClick={() => setConfirming(false)}>{t.giveUpNo}</button>
      </div>
      : <button type="button" className={portal.secondary} onClick={() => setConfirming(true)}>{t.giveUp}</button>}
    {devSpots && <button type="button" className={portal.secondary} onClick={() => void devPlay()}>{t.devPlay}</button>}
  </div>;
}
