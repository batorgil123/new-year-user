"use client";

import { useEffect, useRef, useState } from "react";
import { nowMs } from "@/lib/games";
import styles from "./new-year.module.css";

/** 24 Dec 2026, 17:00 Ulaanbaatar: the party */
export const showStart = Date.parse("2026-12-24T17:00:00+08:00");
// Тооллын төгсгөл: 24 Dec 2026, 18:00 Ulaanbaatar (шинэ оны баярын үдэшлэг)
export const newYear = Date.parse("2026-12-24T18:00:00+08:00");

/** Seconds left to `target` (DEV clock aware), ticking every second; null before the first tick. */
export function useCountdown(target: number, onZero?: () => void) {
  const [seconds, setSeconds] = useState<number | null>(null);
  const zero = useRef(onZero);
  useEffect(() => { zero.current = onZero; });
  useEffect(() => {
    let last: number | null = null;
    const update = () => {
      const left = Math.max(0, Math.ceil((target - nowMs()) / 1000));
      if (last !== null && last > 0 && left === 0) zero.current?.();
      last = left;
      setSeconds(left);
    };
    const first = window.setTimeout(update, 0);
    const timer = window.setInterval(update, 1000);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, [target]);
  return seconds;
}

export const pad = (v: number) => String(v).padStart(2, "0");
export function splitTime(seconds: number) {
  return [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60] as const;
}

// Нисдэг хуудастай (split-flap) цифр: хуучин дээд хагас доош унаж, шинэ доод хагас эргэж буудаг
function FlipDigit({ digit }: { digit: string }) {
  const [state, setState] = useState({ cur: digit, prev: digit, n: 0 });
  if (state.cur !== digit) setState({ cur: digit, prev: state.cur, n: state.n + 1 });
  const { cur, prev, n } = state;
  const moving = n > 0 && prev !== cur;
  return <span className={styles.flap}>
    <span className={`${styles.flapHalf} ${styles.flapTop}`}><span>{cur}</span></span>
    <span className={`${styles.flapHalf} ${styles.flapBottom}`}><span>{cur}</span></span>
    {moving && <span key={`o${n}`} className={`${styles.flapHalf} ${styles.flapBottom} ${styles.flapOld}`}><span>{prev}</span></span>}
    {moving && <span key={`t${n}`} className={`${styles.flapHalf} ${styles.flapTop} ${styles.flapFall}`}><span>{prev}</span></span>}
    {moving && <span key={`b${n}`} className={`${styles.flapHalf} ${styles.flapBottom} ${styles.flapRise}`}><span>{cur}</span></span>}
  </span>;
}

function FlipNumber({ value }: { value: number }) {
  const digits = String(value).padStart(2, "0").split("");
  return <span className={styles.flipNum} aria-hidden="true">
    {digits.map((digit, i) => <FlipDigit key={digits.length - i} digit={digit} />)}
  </span>;
}

/** Four lit boxes (days, hours, minutes, seconds); `doneText` once it reaches zero. */
export function BigCountdown({ seconds, doneText = "ШИНЭ ОНЫ МЭНД!", label }: {
  seconds: number | null; doneText?: string; label?: string;
}) {
  const units = splitTime(seconds ?? 0);
  const names = ["Өдөр", "Цаг", "Мин", "Сек"];
  if (seconds === 0) return <p className={styles.happy} role="status">{doneText}</p>;
  return <div className={styles.countBig} role="timer" aria-label={label}>
    {units.map((value, i) => <div key={names[i]}>
      <strong aria-label={seconds === null ? "–" : String(value)}>{seconds === null ? "––" : <FlipNumber value={value} />}</strong>
      <span>{names[i]}</span>
    </div>)}
  </div>;
}
