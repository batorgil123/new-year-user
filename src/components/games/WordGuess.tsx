"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { LetterMark, MiniState, WordGuessProgress } from "@/lib/games";
import { mn } from "@/locales/mn";
import portal from "@/components/portal/new-year.module.css";
import styles from "./wordguess.module.css";

const t = mn.wordguess;
const LENGTH = 5;
/** The usual Mongolian keyboard rows; Е and Щ (number row on a real keyboard) end row 3 */
const ROWS = ["ФЦУЖЭНГШҮЗКЪ", "ЙЫБӨАХРОЛДП", "ЯЧЁСМИТЬВЮЕЩ"].map((r) => [...r]);
const LETTER = /^[А-ЯЁӨҮ]$/u;
const RANK: Record<LetterMark, number> = { absent: 1, present: 2, correct: 3 };

type Note = { text: string; tone: "bad" | "info" } | null;

/** The 6×5 grid. `typing` fills the next empty row; `fresh` is the row to flip in; `played` shows only rows used. */
export function WordBoard({ progress, typing = "", fresh, played }: {
  progress: WordGuessProgress; typing?: string; fresh?: number; played?: boolean;
}) {
  return <div className={styles.board} role="grid" aria-label={t.tries}>
    {Array.from({ length: played ? progress.guesses.length : progress.maxGuesses }, (_, row) => {
      const guess = progress.guesses[row] ?? (row === progress.guesses.length ? typing : "");
      const marks = progress.marks[row];
      return <div key={row} role="row" className={styles.row} data-fresh={row === fresh || undefined}>
        {Array.from({ length: LENGTH }, (_, i) => {
          const letter = [...guess][i] ?? "";
          const mark = marks?.[i];
          return <span key={i} role="gridcell" className={styles.tile} data-mark={mark}
            data-filled={letter ? "" : undefined} style={{ "--i": i } as React.CSSProperties}
            aria-label={letter ? (mark ? `${letter}: ${t.mark[mark]}` : letter) : undefined}>{letter}</span>;
        })}
      </div>;
    })}
  </div>;
}

/** The ⌫ key: an outline "delete" arrow, bigger than a letter */
function EraseIcon() {
  return <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">
    <path d="M21 5H9l-6 7 6 7h12z" />
    <path d="M17 9.5l-5 5M12 9.5l5 5" />
  </svg>;
}

/** One example row for the how-to screen. */
export function ExampleRow() {
  return <div className={styles.row}>
    {[...t.example].map((letter, i) => <span key={i} className={styles.tile} data-mark={t.exampleMarks[i]}
      aria-label={`${letter}: ${t.mark[t.exampleMarks[i]]}`}>{letter}</span>)}
  </div>;
}

export default function WordGuess({ progress, devWord, busy, onGuess }: {
  progress: WordGuessProgress;
  /** Developer mode "show answer" only */
  devWord?: string;
  busy: boolean;
  onGuess: (word: string) => Promise<MiniState | null>;
}) {
  const [typing, setTyping] = useState("");
  const [note, setNote] = useState<Note>(null);
  const [shake, setShake] = useState(0);
  const [fresh, setFresh] = useState<number>();
  const root = useRef<HTMLDivElement>(null);

  // Board and keyboard together fill a phone screen: scroll the title away once
  useEffect(() => { root.current?.scrollIntoView({ block: "start" }); }, []);

  // Best colour seen for each letter, for the keyboard
  const keys = new Map<string, LetterMark>();
  progress.guesses.forEach((g, row) => [...g].forEach((c, i) => {
    const m = progress.marks[row][i];
    const had = keys.get(c);
    if (!had || RANK[m] > RANK[had]) keys.set(c, m);
  }));

  const add = useCallback((c: string) => {
    setNote(null);
    setTyping((s) => ([...s].length < LENGTH ? s + c : s));
  }, []);
  const erase = useCallback(() => { setNote(null); setTyping((s) => [...s].slice(0, -1).join("")); }, []);

  const send = useCallback(async () => {
    if ([...typing].length < LENGTH) {
      setNote({ text: t.short, tone: "bad" });
      setShake((k) => k + 1);
      return;
    }
    const row = progress.guesses.length;
    const s = await onGuess(typing);
    const outcome = s?.move?.outcome;
    if (outcome === "miss") {
      const left = progress.maxGuesses - row - 1;
      setFresh(row);
      setTyping("");
      setNote({ text: t.left(left), tone: "info" });
    } else if (outcome === "repeat" || outcome === "invalid") {
      setNote({ text: outcome === "repeat" ? t.repeat : t.invalid, tone: "bad" });
      setShake((k) => k + 1);
    }
  }, [typing, progress, onGuess]);

  // A physical keyboard works too (Mongolian layout)
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (busy || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Enter") { e.preventDefault(); void send(); return; }
      if (e.key === "Backspace") { e.preventDefault(); erase(); return; }
      const c = e.key.toUpperCase();
      if (LETTER.test(c)) add(c);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, send, erase, add]);

  const tries = Math.min(progress.guesses.length + 1, progress.maxGuesses);
  return <div className={styles.game} ref={root}>
    <p className={styles.tries} aria-label={`${t.tries} ${tries}/${progress.maxGuesses}`}>
      <span>{t.tries}</span><strong>{tries}/{progress.maxGuesses}</strong>
    </p>
    <div data-shake={shake ? shake % 2 : undefined} className={styles.shaker}>
      <WordBoard progress={progress} typing={typing} fresh={fresh} />
    </div>
    <p className={styles.note} data-tone={note?.tone} role="status" aria-live="polite">{note?.text ?? ""}</p>
    <div className={styles.keyboard}>
      {ROWS.map((row, r) => <div key={r} className={styles.keyRow}>
        {row.map((c) => <button key={c} type="button" className={styles.key} data-mark={keys.get(c)}
          aria-label={keys.get(c) ? `${c}: ${t.mark[keys.get(c)!]}` : c}
          disabled={busy} onClick={() => add(c)}>{c}</button>)}
        {r === 1 && <button type="button" className={styles.key} data-wide aria-label={t.erase}
          disabled={busy || !typing} onClick={erase}><EraseIcon /></button>}
      </div>)}
    </div>
    <button type="button" className={portal.primary} disabled={busy} onClick={() => void send()}>{t.submit}</button>
    {devWord && <button type="button" className={portal.secondary}
      onClick={() => { setTyping(devWord); setNote(null); }}>{t.devFill}</button>}
  </div>;
}
