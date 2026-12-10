"use client";

import { useMemo, useState } from "react";
import type { ConnectionsData, ConnectionsGroup, ConnectionsProgress, MiniState } from "@/lib/games";
import { mn } from "@/locales/mn";
import portal from "@/components/portal/new-year.module.css";
import styles from "./connections.module.css";

const t = mn.connections;
type Note = { text: string; tone: "good" | "bad" | "info" } | null;

/** A solved (or, after the game, missed) group: title over its four words. */
export function GroupBar({ group, missed }: { group: ConnectionsGroup; missed?: boolean }) {
  return <div className={styles.group} data-level={group.level} data-missed={missed || undefined}>
    <strong>{missed ? `${t.missed} · ${group.title}` : group.title}</strong>
    <span>{group.words.join(" · ")}</span>
  </div>;
}

/** Remaining mistakes as snowballs: filled = still allowed. */
export function Mistakes({ progress }: { progress: ConnectionsProgress }) {
  const left = progress.maxMistakes - progress.mistakes;
  return <span className={styles.lives} role="img" aria-label={`${t.mistakesLeft}: ${left}`}>
    {Array.from({ length: progress.maxMistakes }, (_, i) => <i key={i} data-on={i < left || undefined} />)}
  </span>;
}

export default function Connections({ data, progress, devGroups, busy, onGuess }: {
  data: ConnectionsData;
  progress: ConnectionsProgress;
  /** Developer mode "show answer" only */
  devGroups?: ConnectionsGroup[];
  busy: boolean;
  onGuess: (words: string[]) => Promise<MiniState | null>;
}) {
  const [order, setOrder] = useState(data.words);
  const [picked, setPicked] = useState<string[]>([]);
  const [note, setNote] = useState<Note>(null);
  // Flips on every wrong guess so the shake animation replays
  const [shake, setShake] = useState(0);

  const taken = useMemo(() => new Set(progress.found.flatMap((g) => g.words)), [progress.found]);
  const left = order.filter((w) => !taken.has(w));
  const devNext = devGroups?.find((g) => !progress.found.some((f) => f.title === g.title));

  function toggle(word: string) {
    setNote(null);
    setPicked((p) => (p.includes(word) ? p.filter((w) => w !== word) : p.length < 4 ? [...p, word] : p));
  }

  function shuffle() {
    const next = [...order];
    for (let i = next.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [next[i], next[j]] = [next[j], next[i]];
    }
    setOrder(next);
  }

  async function send() {
    const s = await onGuess(picked);
    const outcome = s?.move?.outcome;
    if (!s || !outcome) return;
    const p = s.progress as ConnectionsProgress | undefined;
    if (outcome === "correct") {
      setNote({ text: t.correct(p?.found.at(-1)?.title ?? ""), tone: "good" });
      setPicked([]);
    } else if (outcome === "wrong") {
      setNote({ text: t.wrong(p ? p.maxMistakes - p.mistakes : 0), tone: "bad" });
      setShake((k) => k + 1);
    } else {
      setNote({ text: outcome === "repeat" ? t.repeat : t.invalid, tone: "info" });
    }
  }

  return <div className={styles.game}>
    {progress.found.length > 0 && <div className={styles.groups}>
      {progress.found.map((g) => <GroupBar key={g.title} group={g} />)}
    </div>}
    <div className={styles.grid} data-shake={shake ? shake % 2 : undefined}>
      {left.map((w) => <button key={w} type="button" className={styles.tile}
        aria-pressed={picked.includes(w)} data-long={w.length > 7 || undefined}
        disabled={busy} onClick={() => toggle(w)}>{w}</button>)}
    </div>
    <p className={styles.note} data-tone={note?.tone} role="status" aria-live="polite">
      {note ? note.text : t.pick(picked.length)}
    </p>
    <div className={styles.tools}>
      <button type="button" className={styles.tool} disabled={busy} onClick={shuffle}>{t.shuffle}</button>
      <button type="button" className={styles.tool} disabled={busy || picked.length === 0}
        onClick={() => { setPicked([]); setNote(null); }}>{t.deselect}</button>
    </div>
    <button type="button" className={portal.primary} disabled={busy || picked.length !== 4}
      onClick={() => void send()}>{t.submit}</button>
    {devNext && <button type="button" className={portal.secondary}
      onClick={() => { setPicked(devNext.words); setNote(null); }}>{t.devNext}</button>}
  </div>;
}
