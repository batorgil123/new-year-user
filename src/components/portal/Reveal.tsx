"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { devChangeEvent, fetchReveal, type Reveal as RevealState, type RevealId } from "@/lib/games";
import { mn } from "@/locales/mn";
import { BigCountdown, useCountdown } from "./Countdown";
import styles from "./new-year.module.css";

const t = mn.reveal;
const seenKey = (id: RevealId) => `mcstnRevealSeen:${id}`;
const ubDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ulaanbaatar", year: "numeric", month: "2-digit", day: "2-digit" });

/** Asks the server whether a locked screen is open; the content only exists in its answer. */
function useReveal<C>(token: string, id: RevealId) {
  const [state, setState] = useState<RevealState<C> | null>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(() => {
    fetchReveal<C>(token, id).then((r) => { setState(r); setFailed(false); }).catch(() => setFailed(true));
  }, [token, id]);
  useEffect(() => {
    const first = window.setTimeout(load, 0);
    window.addEventListener(devChangeEvent, load);
    return () => { window.clearTimeout(first); window.removeEventListener(devChangeEvent, load); };
  }, [load]);
  return { state, failed, load };
}

/** Closed blue curtain, a spotlight and a lit sign, counting down to the reveal. */
function ComingSoon({ title, revealAt, onZero }: { title: string; revealAt: string; onZero: () => void }) {
  const seconds = useCountdown(Date.parse(revealAt), onZero);
  return <section className={styles.soonStage} aria-labelledby="soon-title">
    <i className={styles.soonDrape} aria-hidden="true" />
    <i className={styles.soonDrape} data-right aria-hidden="true" />
    <i className={styles.soonSpot} aria-hidden="true" />
    <i className={styles.soonValance} aria-hidden="true" />
    <div className={styles.soonBody}>
      <p className={styles.kicker}>{t.soon}</p>
      <h2 id="soon-title" className={styles.soonSign}>{title}</h2>
      <p className={styles.soonLine}>{t.opensOn(ubDay.format(new Date(revealAt)))}</p>
      <BigCountdown seconds={seconds} doneText={t.opening} label={t.left} />
    </div>
  </section>;
}

/**
 * A screen that stays behind the curtain until its reveal date (server config/reveals.ts).
 * When it opens (the date passes while watching, or the first visit after it) the
 * curtain parts once.
 */
export default function Reveal<C>({ token, id, title, children }: {
  token: string; id: RevealId; title: string; children: (content: C) => ReactNode;
}) {
  const { state, failed, load } = useReveal<C>(token, id);
  const sawLocked = useRef(false);
  const [parting, setParting] = useState(false);
  const retry = useRef(0);

  useEffect(() => {
    if (!state) return;
    if (!state.open) { sawLocked.current = true; return; }
    let seen = false;
    try { seen = localStorage.getItem(seenKey(id)) === "1"; localStorage.setItem(seenKey(id), "1"); } catch { /* closed */ }
    if (sawLocked.current || !seen) {
      const start = window.setTimeout(() => setParting(true), 0);
      return () => window.clearTimeout(start);
    }
  }, [state, id]);

  // Countdown reached zero: ask again; the server's clock decides, so retry briefly if it hasn't opened yet
  const onZero = useCallback(() => {
    retry.current = 0;
    const ask = () => {
      load();
      if (++retry.current < 5) window.setTimeout(ask, 2000);
    };
    ask();
  }, [load]);
  useEffect(() => { if (state?.open) retry.current = 99; }, [state]);

  if (failed && !state) return <div className={styles.card}>
    <p role="alert">{t.error}</p>
    <button className={styles.secondary} onClick={load}>{t.retry}</button>
  </div>;
  if (!state) return <div className={styles.card} aria-busy="true" />;
  if (!state.open) return <ComingSoon title={title} revealAt={state.revealAt} onZero={onZero} />;
  return <div className={styles.revealed}>
    {children(state.content)}
    {parting && <div className={styles.parting} aria-hidden="true" onAnimationEnd={(e) => { if (e.target === e.currentTarget) setParting(false); }}>
      <i className={styles.soonDrape} /><i className={styles.soonDrape} data-right />
    </div>}
  </div>;
}
