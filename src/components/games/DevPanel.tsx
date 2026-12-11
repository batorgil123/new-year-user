"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { devAllowed, devCleanFuture, devClear, devFill, devLogin, devReset, devSchedule, devUsers, getDevAnswer, getDevNow, getDevReveal, setDevAnswer, setDevNow, setDevReveal, type GameType } from "@/lib/games";
import { dateLabel, gameNames, mn } from "@/locales/mn";
import styles from "./games.module.css";

const t = mn.dev;
// 13–25 Dec: one day before the start and one after the close
const DAYS = Array.from({ length: 13 }, (_, i) => `2026-12-${String(13 + i).padStart(2, "0")}`);
const ubParts = (iso: string) => {
  const local = new Date(Date.parse(iso) + 8 * 3600_000).toISOString();
  return { day: local.slice(0, 10), time: local.slice(11, 16) };
};

/**
 * Floating developer tools (GAMES_SPEC §11). Shows only in a non-production build
 * AND when the API answers the dev endpoints (DEV_MODE=true, NODE_ENV=development).
 */
export default function DevPanel({ token, email, sessionKey }: { token: string; email: string; sessionKey: string }) {
  const [users, setUsers] = useState<{ id: string; name: string; email: string }[] | null>(null);
  const [open, setOpen] = useState(false);
  const [override, setOverride] = useState<string | null>(null);
  const [day, setDay] = useState("2026-12-14");
  const [time, setTime] = useState("10:00");
  const [note, setNote] = useState("");
  const [showAnswer, setShowAnswer] = useState(false);
  const [reveal, setReveal] = useState(false);
  const [games, setGames] = useState<Record<string, GameType>>({});
  /** The DEV button sits in the top bar, before the day/night button (CityShell's slot) */
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const find = window.setTimeout(() => setSlot(document.getElementById("dev-slot")), 0);
    return () => window.clearTimeout(find);
  }, []);

  useEffect(() => {
    if (!devAllowed) return;
    devUsers().then(setUsers).catch(() => setUsers(null));
    devSchedule().then((s) => setGames(Object.fromEntries(s.map((d) => [d.day, d.game])))).catch(() => {});
    const first = window.setTimeout(() => {
      const now = getDevNow();
      setOverride(now);
      setShowAnswer(getDevAnswer());
      setReveal(getDevReveal());
      if (now) { const p = ubParts(now); setDay(p.day); setTime(p.time); }
    }, 0);
    return () => window.clearTimeout(first);
  }, []);

  if (!devAllowed || !users) return null;

  /** Picking a day or a time takes effect at once; the button re-applies after "real clock". */
  function apply(nextDay = day, nextTime = time) {
    if (!/^\d{2}:\d{2}$/.test(nextTime)) return; // time field half-typed
    const iso = `${nextDay}T${nextTime}:00+08:00`;
    setDevNow(iso); setOverride(iso); setNote("");
  }

  function realClock() {
    setDevNow(null); setOverride(null); setNote("");
  }

  async function switchUser(next: string) {
    const session = await devLogin(next);
    localStorage.setItem(sessionKey, JSON.stringify(session));
    window.location.reload();
  }

  async function reset() {
    try {
      const r = await devReset(token, day);
      setNote(`${dateLabel(r.day)}: ${t.resetDone(r.reset)}`);
      setDevNow(getDevNow()); // refresh the game card
    } catch (e) { setNote(String(e instanceof Error ? e.message : e)); }
  }

  async function cleanFuture() {
    try {
      const r = await devCleanFuture();
      setNote(t.cleanedFuture(r.removed, r.after));
      setDevNow(getDevNow()); // refresh the game card and the strip
    } catch (e) { setNote(String(e instanceof Error ? e.message : e)); }
  }

  async function fill() {
    setNote("…");
    try {
      const r = await devFill();
      setNote(t.filled(r.players, r.upTo));
    } catch (e) { setNote(String(e instanceof Error ? e.message : e)); }
  }

  async function clear() {
    try { setNote(t.cleared((await devClear()).removed)); } catch (e) { setNote(String(e instanceof Error ? e.message : e)); }
  }

  const shown = override ? ubParts(override) : null;

  const toggle = <button className={styles.devToggle} data-on={override ? "" : undefined} data-inline={slot ? undefined : ""}
    aria-expanded={open} onClick={() => setOpen((o) => !o)}>
    {t.open}
  </button>;

  return <>
    {slot ? createPortal(toggle, slot) : toggle}
    {open && <section className={styles.devPanel} aria-label={t.title}>
      <div className={styles.devHead}>
        <h2>{t.title}</h2>
        <button className={styles.devBtn} onClick={() => setOpen(false)}>{t.close}</button>
      </div>

      <p className={styles.devStatus} role="status">{shown ? t.override(shown.day, shown.time) : t.realClock}</p>
      <div className={styles.devRow}>
        <label>{t.day}
          <select value={day} onChange={(e) => { setDay(e.target.value); apply(e.target.value, time); }}>
            {DAYS.map((d) => <option key={d} value={d}>{games[d] ? `${dateLabel(d)} · ${gameNames[games[d]]}` : dateLabel(d)}</option>)}
          </select>
        </label>
        <label>{t.time}
          <input type="time" value={time} onChange={(e) => { setTime(e.target.value); apply(day, e.target.value); }} />
        </label>
      </div>
      <div className={styles.devRow}>
        <button className={styles.devBtn} aria-pressed={!!override} onClick={() => apply()}>{t.apply}</button>
        <button className={styles.devBtn} aria-pressed={!override} onClick={realClock}>{t.realClock}</button>
      </div>
      <button className={styles.devBtn} aria-pressed={showAnswer}
        onClick={() => { setDevAnswer(!showAnswer); setShowAnswer(!showAnswer); }}>
        {showAnswer ? "☑" : "☐"} {t.showAnswer}
      </button>
      <button className={styles.devBtn} aria-pressed={reveal}
        onClick={() => { setDevReveal(!reveal); setReveal(!reveal); }}>
        {reveal ? "☑" : "☐"} {t.previewReveal}
      </button>

      <h2>{t.users}</h2>
      <ul className={styles.devUsers}>
        {users.map((u) => <li key={u.id}>
          <button className={styles.devBtn} aria-pressed={u.email === email} style={{ width: "100%" }}
            onClick={() => void switchUser(u.email)}>
            {u.name} · {u.email}{u.email === email ? ` (${t.current})` : ""}
          </button>
        </li>)}
      </ul>

      <button className={styles.devBtn} onClick={() => void reset()}>{t.reset}</button>
      <button className={styles.devBtn} onClick={() => void cleanFuture()}>{t.cleanFuture}</button>
      <div className={styles.devRow}>
        <button className={styles.devBtn} onClick={() => void fill()}>{t.fill}</button>
        <button className={styles.devBtn} onClick={() => void clear()}>{t.clear}</button>
      </div>
      {note && <p className={styles.devStatus} role="status">{note}</p>}
      <p className={styles.devNote}>{t.later}</p>
    </section>}
  </>;
}
