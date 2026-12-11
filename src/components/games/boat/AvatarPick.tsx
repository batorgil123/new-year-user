"use client";

import { useEffect, useRef, useState } from "react";
import { mn } from "@/locales/mn";
import portal from "@/components/portal/new-year.module.css";
import { AVATARS, renderAvatar } from "./avatars";
import styles from "./boat.module.css";

const t = mn.boat;
const keyFor = (userId: string) => `mcstnBoatAvatar:${userId}`;

/** The avatar this player picked last time, or one from their id. */
export function savedAvatar(userId: string): number {
  try {
    const n = Number(localStorage.getItem(keyFor(userId)));
    if (Number.isInteger(n) && n >= 0 && n < AVATARS.length && localStorage.getItem(keyFor(userId)) !== null) return n;
  } catch { /* storage closed */ }
  let h = 0;
  for (const ch of userId) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % AVATARS.length;
}

function Portrait({ index, size }: { index: number; size: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = cv.height = Math.round(size * dpr);
    renderAvatar(cv, index, size);
  }, [index, size]);
  return <canvas ref={ref} className={styles.portrait} style={{ width: size, height: size }} aria-hidden="true" />;
}

/** Pick 1 of 12 avatars before the race; remembered for next time. */
export default function AvatarPick({ userId, busy, onConfirm }: {
  userId: string; busy: boolean; onConfirm: (avatar: number) => void;
}) {
  const [pick, setPick] = useState(() => savedAvatar(userId));

  function go() {
    try { localStorage.setItem(keyFor(userId), String(pick)); } catch { /* storage closed */ }
    onConfirm(pick);
  }

  return <>
    <h2 className={styles.pickTitle}>{t.pickTitle}</h2>
    <div className={styles.pickHero}>
      <Portrait index={pick} size={112} />
      <div>
        <strong>{AVATARS[pick].n}</strong>
        <p>{t.pickLine}</p>
      </div>
    </div>
    <div className={styles.avGrid} role="radiogroup" aria-label={t.pickTitle}>
      {AVATARS.map((a, i) => <button key={a.n} type="button" role="radio" aria-checked={pick === i}
        className={styles.av} onClick={() => setPick(i)}>
        <Portrait index={i} size={58} />
        <span>{a.n}</span>
      </button>)}
    </div>
    <button className={portal.primary} disabled={busy} onClick={go}>{t.pickGo}</button>
  </>;
}
