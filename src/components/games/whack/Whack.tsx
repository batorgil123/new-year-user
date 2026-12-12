"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import type { MiniState, WhackData, WhackProgress } from "@/lib/games";
import { mn } from "@/locales/mn";
import portal from "@/components/portal/new-year.module.css";
import { HOLES, Round, perfectTaps, popAt, type PopKind, type Tap } from "./rules";
import { playWhack, setWhackSound } from "./sfx";
import styles from "./whack.module.css";

const t = mn.whack;
/** A hit snowman stays bonked this long before it drops */
const BONK_MS = 250;
const COUNTDOWN_S = 3;

type Phase = "ready" | "countdown" | "running" | "paused" | "over" | "lost";
type Float = { value: number; key: number };

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Original pixel-soft art: a snowman, the golden one, a gift box */
export function Figure({ kind }: { kind: PopKind }) {
  if (kind === "gift") return <svg viewBox="0 0 60 64" className={styles.art} aria-hidden="true">
    <rect x="8" y="22" width="44" height="38" rx="3" fill="#c8323c" />
    <rect x="8" y="22" width="44" height="9" fill="#a3262f" />
    <rect x="26" y="22" width="8" height="38" fill="#ffd34d" />
    <rect x="8" y="34" width="44" height="6" fill="#ffd34d" />
    <path d="M30 22 C 20 8, 10 14, 18 22 Z M30 22 C 40 8, 50 14, 42 22 Z" fill="#ffd34d" stroke="#e8b54a" strokeWidth="1.5" />
    <circle cx="30" cy="21" r="3.5" fill="#e8b54a" />
  </svg>;
  const gold = kind === "gold";
  const body = gold ? "#ffd34d" : "#f4f7fb";
  const shade = gold ? "#e8a93a" : "#c9d6e6";
  return <svg viewBox="0 0 60 80" className={styles.art} aria-hidden="true">
    <circle cx="30" cy="62" r="18" fill={body} />
    <path d="M14 66 A 18 18 0 0 0 46 66 A 18 12 0 0 1 14 66 Z" fill={shade} />
    <circle cx="30" cy="33" r="13" fill={body} />
    <path d="M19 38 A 13 13 0 0 0 41 38 A 13 8 0 0 1 19 38 Z" fill={shade} />
    <rect x="17" y="18" width="26" height="4" rx="1" fill="#1c2533" />
    <rect x="21" y="4" width="18" height="15" rx="1.5" fill="#1c2533" />
    <rect x="21" y="14" width="18" height="3" fill={gold ? "#c8323c" : "#c8323c"} />
    <circle cx="25.5" cy="31" r="1.8" fill="#1c2533" />
    <circle cx="34.5" cy="31" r="1.8" fill="#1c2533" />
    <path d="M30 34 L 40 36.5 L 30 37.5 Z" fill="#ee8a2c" />
    <path d="M17 44 Q 30 50 43 44 L 43 48 Q 30 54 17 48 Z" fill="#c8323c" />
    <rect x="36" y="47" width="5" height="11" rx="1.5" fill="#a3262f" />
    <circle cx="30" cy="58" r="1.8" fill="#1c2533" />
    <circle cx="30" cy="66" r="1.8" fill="#1c2533" />
    {gold && <g fill="#fff6c9">
      <path d="M8 22 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 Z" />
      <path d="M51 46 l1.5 3.5 3.5 1.5 -3.5 1.5 -1.5 3.5 -1.5 -3.5 -3.5 -1.5 3.5 -1.5 Z" />
    </g>}
  </svg>;
}

/** One snow mound, the figure rising from behind it */
function Mound({ hole, kind, up, bonked, jammed, float, onTap }: {
  hole: number; kind: PopKind | null; up: boolean; bonked: boolean; jammed: boolean;
  float: Float | null; onTap: (hole: number) => void;
}) {
  return <button type="button" className={styles.cell} data-hole={hole} data-jam={jammed ? "" : undefined}
    aria-label={up && kind ? `${t.mound(hole + 1)}: ${t.kinds[kind]}` : t.mound(hole + 1)}
    onPointerDown={(e: ReactPointerEvent) => { e.preventDefault(); onTap(hole); }}
    onClick={(e) => { if (e.detail === 0) onTap(hole); }}
    onContextMenu={(e) => e.preventDefault()}>
    <span className={styles.pit}>
      {kind && <span className={styles.fig} data-up={up ? "" : undefined} data-bonk={bonked ? "" : undefined} data-kind={kind}>
        <Figure kind={kind} />
      </span>}
    </span>
    <span className={styles.mound} aria-hidden="true" />
    {float && <span key={float.key} className={styles.float} data-neg={float.value < 0 ? "" : undefined} aria-hidden="true">
      {float.value > 0 ? `+${float.value}` : `−${-float.value}`}
    </span>}
  </button>;
}

/**
 * The round (GAMES_SPEC §8.3). A clock that stops while paused or in the background runs
 * the day's pop-ups; each tap is played by the shared rules at once and recorded as
 * [ms into the round, mound]. At 30 s the taps go to the server, which counts its own score.
 */
export default function Whack({ data, progress, devAuto, sound, onBegin, onRound, onResults }: {
  data: WhackData;
  /** The city's sound switch */
  sound: boolean;
  progress: WhackProgress;
  /** DEV "show answer": a bot taps every snowman */
  devAuto: boolean;
  /** Tells the server the round started (a reload mid-round then ends it at 0) */
  onBegin: () => Promise<MiniState | null>;
  /** Sends the finished round; null if it failed */
  onRound: (move: { taps: Tap[]; earned: number }) => Promise<MiniState | null>;
  /** After the round: on to the results */
  onResults: () => void;
}) {
  const [phase, setPhaseState] = useState<Phase>(progress.begun && !progress.round ? "lost" : "ready");
  const [count, setCount] = useState(COUNTDOWN_S);
  const [secondsLeft, setSecondsLeft] = useState(Math.ceil(data.roundMs / 1000));
  const [earned, setEarned] = useState(0);
  /** Per mound: the pop showing (index) or -1, and whether the mound is jammed */
  const [shown, setShown] = useState<{ pop: number[]; jam: boolean[] }>({ pop: Array(HOLES).fill(-1), jam: Array(HOLES).fill(false) });
  const [floats, setFloats] = useState<(Float | null)[]>(Array(HOLES).fill(null));
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [note, setNote] = useState("");

  const phaseRef = useRef<Phase>(phase);
  const round = useRef(new Round(data.pops));
  const taps = useRef<Tap[]>([]);
  const bonkedAt = useRef(new Map<number, number>());
  /** Round clock: ms run before the last resume, and when that was */
  const clock = useRef({ ran: 0, since: 0 });
  const bot = useRef<Tap[]>([]);
  const pending = useRef<{ taps: Tap[]; earned: number } | null>(null);
  const floatKey = useRef(0);

  useEffect(() => { setWhackSound(sound); return () => setWhackSound(false); }, [sound]);

  const setPhase = (p: Phase) => { phaseRef.current = p; setPhaseState(p); };
  const now = () => {
    const c = clock.current;
    return phaseRef.current === "running" ? c.ran + (performance.now() - c.since) : c.ran;
  };

  const tap = useCallback((hole: number) => {
    if (phaseRef.current !== "running") return;
    const at = Math.round(now());
    if (at > data.roundMs) return;
    taps.current.push([at, hole]);
    const res = round.current.tap(at, hole);
    if (res.kind === "hit") {
      bonkedAt.current.set(res.pop, at);
      setEarned(round.current.tally.earned);
      const key = ++floatKey.current;
      setFloats((f) => f.map((x, i) => (i === hole ? { value: res.value, key } : x)));
      window.setTimeout(() => setFloats((f) => f.map((x) => (x?.key === key ? null : x))), 650);
      playWhack(res.value > 1 ? "gold" : res.value > 0 ? "hit" : "gift");
    } else if (res.kind === "empty") playWhack("empty");
  }, [data.roundMs]);

  const send = useCallback(async () => {
    const move = pending.current;
    if (!move) return;
    setSending(true);
    setFailed(false);
    const res = await onRound(move);
    setSending(false);
    if (!res) { setFailed(true); return; }
    pending.current = null;
    const counted = (res.progress as WhackProgress | undefined)?.round;
    if (counted?.rejected === "mismatch") setNote(t.mismatch);
    else if (counted?.rejected === "too-fast") setNote(t.tooFast);
  }, [onRound]);

  const go = () => {
    if (phaseRef.current !== "ready") return;
    setPhase("countdown");
    setCount(COUNTDOWN_S);
  };

  // 3, 2, 1, then the round starts (and the server hears of it)
  useEffect(() => {
    if (phase !== "countdown") return;
    const id = window.setTimeout(() => {
      if (count > 1) { setCount(count - 1); return; }
      clock.current = { ran: 0, since: performance.now() };
      bot.current = devAuto ? perfectTaps(data.pops) : [];
      setPhase("running");
      void onBegin();
    }, 1000);
    return () => window.clearTimeout(id);
  }, [phase, count, devAuto, data.pops, onBegin]);

  // The round's clock: which pop shows where, the seconds left; stops while hidden
  useEffect(() => {
    let raf = 0;
    let sig = "";
    let secs = -1;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      if (phaseRef.current !== "running") return;
      const at = now();
      while (bot.current.length && bot.current[0][0] <= at) tap(bot.current.shift()![1]);
      if (at >= data.roundMs) {
        clock.current = { ran: data.roundMs, since: 0 };
        setPhase("over");
        setShown({ pop: Array(HOLES).fill(-1), jam: Array(HOLES).fill(false) });
        pending.current = { taps: taps.current, earned: round.current.tally.earned };
        void send();
        return;
      }
      const r = round.current;
      const pop = Array.from({ length: HOLES }, (_, h) => {
        const i = popAt(data.pops, r.hit, h, at);
        if (i >= 0) return i;
        // A hit one stays a moment, bonked
        for (const [j, hitAt] of bonkedAt.current) if (data.pops[j].hole === h && at - hitAt < BONK_MS) return j;
        return -1;
      });
      const jam = Array.from({ length: HOLES }, (_, h) => r.jammedUntil(h) > at);
      const next = pop.join() + "|" + jam.join();
      if (next !== sig) { sig = next; setShown({ pop, jam }); }
      const s = Math.max(0, Math.ceil((data.roundMs - at) / 1000));
      if (s !== secs) { secs = s; setSecondsLeft(s); }
    };
    raf = requestAnimationFrame(frame);
    const onHide = () => {
      if (!document.hidden || phaseRef.current !== "running") return;
      pause();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => { cancelAnimationFrame(raf); document.removeEventListener("visibilitychange", onHide); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, tap, send]);

  function pause() {
    if (phaseRef.current !== "running") return;
    clock.current = { ran: now(), since: 0 };
    setPhase("paused");
  }
  const resume = () => {
    if (phaseRef.current !== "paused") return;
    clock.current = { ran: clock.current.ran, since: performance.now() };
    setPhase("running");
  };

  // Keyboard: 1–9, row by row
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= 9) { e.preventDefault(); tap(n - 1); }
    };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, [tap]);

  const still = reducedMotion();
  const bonked = (i: number) => round.current.hit.has(i);

  return <div className={styles.game} data-still={still ? "" : undefined}>
    <div className={styles.hud}>
      <span className={styles.chip} data-low={secondsLeft <= 5 && phase === "running" ? "" : undefined}>{t.timeLeft(secondsLeft)}</span>
      <strong className={styles.earned} data-earned={earned}>{t.earned(earned)}</strong>
      <button type="button" className={styles.pauseBtn} aria-label={t.pause} disabled={phase !== "running"} onClick={pause}>❚❚</button>
    </div>
    <div className={styles.boardWrap}>
      <div className={styles.board} role="group" aria-label={t.board}>
        {Array.from({ length: HOLES }, (_, h) => {
          const i = shown.pop[h];
          return <Mound key={h} hole={h} kind={i >= 0 ? data.pops[i].kind : null} up={i >= 0}
            bonked={i >= 0 && bonked(i)} jammed={shown.jam[h]} float={floats[h]} onTap={tap} />;
        })}
      </div>
      {phase === "ready" && <div className={styles.overlay}>
        <strong>{t.ready}</strong>
        <button type="button" className={portal.primary} onClick={go}>{t.start}</button>
      </div>}
      {phase === "countdown" && <div className={styles.overlay} aria-live="assertive">
        <strong className={styles.count}>{count}</strong>
      </div>}
      {phase === "paused" && <div className={styles.overlay} data-solid>
        <strong>{t.paused}</strong>
        <button type="button" className={portal.primary} onClick={resume}>{t.resume}</button>
      </div>}
      {phase === "lost" && <div className={styles.overlay} data-solid role="status">
        <span>{t.lost}</span>
        <button type="button" className={portal.primary} onClick={() => { void onBegin().then(onResults); }}>{t.seeResults}</button>
      </div>}
      {phase === "over" && <div className={styles.overlay} role="status">
        {sending ? <span>{t.sending}</span> : failed ? <>
          <span>{t.sendFailed}</span>
          <button type="button" className={portal.primary} onClick={() => void send()}>{t.resend}</button>
        </> : <>
          <strong>{t.timeUp}</strong>
          <span>{t.outOf(earned, data.max)}</span>
          <button type="button" className={portal.primary} onClick={onResults}>{t.seeResults}</button>
        </>}
      </div>}
    </div>
    {note && <p className={styles.note} role="status">{note}</p>}
    {devAuto && <p className={styles.dev}>{t.devAuto}</p>}
  </div>;
}

/** The how-to example: a snowman up, a golden one, a gift */
export function WhackExample() {
  return <div className={styles.example} aria-label={t.exampleLine} role="img">
    {(["snowman", "gold", "gift"] as const).map((k) => <div key={k} className={styles.cell} data-static>
      <span className={styles.pit}><span className={styles.fig} data-up data-kind={k}><Figure kind={k} /></span></span>
      <span className={styles.mound} />
    </div>)}
  </div>;
}
