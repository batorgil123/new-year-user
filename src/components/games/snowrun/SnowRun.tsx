"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import type { MiniState, SnowRunData, SnowRunProgress } from "@/lib/games";
import { mn } from "@/locales/mn";
import portal from "@/components/portal/new-year.module.css";
import { SnowRunBot } from "./bot";
import { H, W, drawScene, nightness } from "./draw";
import { DUCK, DUCK_UP, FPS, JUMP, JUMP_UP, RunSim, type InputEvent } from "./sim";
import styles from "./snowrun.module.css";

const t = mn.snowrun;
const STEP = 1000 / FPS;
/** A drag this far down while pressing is a swipe: duck instead of jump */
const SWIPE_PX = 22;

type Phase = "ready" | "running" | "paused" | "over";

/** DEV autoplay distances per run (m), set by tests in sessionStorage; empty = to the finish */
function devStops(): number[] {
  try { return (sessionStorage.getItem("mcstnSnowRunStops") ?? "").split(",").filter(Boolean).map(Number); } catch { return []; }
}

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The game (GAMES_SPEC §8.1). A fixed 60 fps step runs the shared simulation; each input is
 * recorded with the frame it came before, and at the end of the run the inputs go to the
 * server, which replays them. Pauses itself when the app goes to the background.
 */
export default function SnowRun({ data, progress, devAuto, onBegin, onRun, onResults }: {
  data: SnowRunData;
  progress: SnowRunProgress;
  /** DEV "show answer": a bot plays */
  devAuto: boolean;
  /** Tells the server a run started (a reload mid-run then forfeits it) */
  onBegin: (run: number) => Promise<MiniState | null>;
  /** Sends a finished run; null if it failed */
  onRun: (move: { run: number; events: InputEvent[]; mm: number }) => Promise<MiniState | null>;
  /** After the last run: on to the results */
  onResults: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  const [meters, setMeters] = useState(0);
  const [night, setNight] = useState(false);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [note, setNote] = useState("");
  /** The run just finished, as the server counted it */
  const [last, setLast] = useState<{ m: number; finished: boolean } | null>(null);

  /** The run going or next (0-based); the ref is for the loop, the state for the screen */
  const run = useRef(progress.runs.length);
  const [runIdx, setRunIdx] = useState(progress.runs.length);
  const setRun = (k: number) => { run.current = k; setRunIdx(k); };
  const sim = useRef(new RunSim(data.course));
  const events = useRef<InputEvent[]>([]);
  const bot = useRef<SnowRunBot | null>(null);
  const phaseRef = useRef<Phase>("ready");
  const pending = useRef<{ run: number; events: InputEvent[]; mm: number } | null>(null);
  const press = useRef<{ id: number; y: number; swiped: boolean } | null>(null);

  const setP = (p: Phase) => { phaseRef.current = p; setPhase(p); };

  const input = useCallback((code: number) => {
    if (phaseRef.current !== "running") return;
    const s = sim.current;
    if (code === JUMP && s.jumpHeld) return;
    if (code === DUCK && s.duckHeld) return;
    if (code === JUMP_UP && !s.jumpHeld) return;
    if (code === DUCK_UP && !s.duckHeld) return;
    events.current.push([s.frame, code]);
    s.input(code);
  }, []);

  const send = useCallback(async () => {
    const move = pending.current;
    if (!move) return;
    setSending(true);
    setFailed(false);
    const res = await onRun(move);
    setSending(false);
    if (!res) { setFailed(true); return; }
    pending.current = null;
    const runs = (res.progress as SnowRunProgress | undefined)?.runs ?? [];
    const counted = runs[move.run];
    if (counted?.rejected === "mismatch") setNote(t.mismatch(counted.m));
    else if (counted?.rejected === "too-fast") setNote(t.tooFast);
    setLast({ m: counted?.m ?? Math.floor(move.mm / 1000), finished: !!counted && !counted.crashed });
    setRun(runs.length);
  }, [onRun]);

  const start = useCallback(() => {
    if (phaseRef.current !== "ready") return;
    sim.current = new RunSim(data.course);
    events.current = [];
    setNote("");
    setLast(null);
    if (devAuto) {
      const stop = devStops()[run.current];
      bot.current = new SnowRunBot(data.course, stop ? stop * 1000 : Infinity);
    } else bot.current = null;
    setP("running");
    const k = run.current;
    void onBegin(k).then((res) => {
      if (res?.move?.outcome === "abandoned") {
        // A run started on an earlier page was never finished: it counts 0 m, this is the next
        setRun((res.progress as SnowRunProgress | undefined)?.runs.length ?? k + 1);
        setNote(t.abandoned);
      }
    });
  }, [data.course, devAuto, onBegin]);

  // The loop: fixed steps, drawn every animation frame; stops while hidden
  useEffect(() => {
    const canvas = canvasRef.current;
    const c = canvas?.getContext("2d");
    if (!canvas || !c) return;
    c.imageSmoothingEnabled = false;
    const still = reducedMotion();
    let raf = 0, lastT = performance.now(), acc = 0, shownM = -1, shownNight = false;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const s = sim.current;
      if (phaseRef.current === "running") {
        acc += Math.min(100, now - lastT);
        while (acc >= STEP && !s.over) {
          if (bot.current) for (const code of bot.current.decide(s)) input(code);
          s.step();
          acc -= STEP;
        }
        if (s.over) {
          setP("over");
          pending.current = { run: run.current, events: events.current, mm: s.mm };
          void send();
        }
      }
      lastT = now;
      drawScene(c, {
        mm: s.mm, y: s.y, ducking: s.ducking, grounded: s.grounded, frame: s.frame, crashed: s.crashed,
        course: data.course, dayMm: data.dayMm, finishMm: data.finishMm, t: now, still,
      });
      const m = Math.floor(s.mm / 1000);
      if (m !== shownM) { shownM = m; setMeters(m); }
      const isNight = nightness(s.mm, data.dayMm) > 0.5;
      if (isNight !== shownNight) { shownNight = isNight; setNight(isNight); }
    };
    raf = requestAnimationFrame(frame);
    const onHide = () => {
      if (!document.hidden || phaseRef.current !== "running") return;
      // Let go of whatever was held: the finger may come back up somewhere else
      input(JUMP_UP);
      input(DUCK_UP);
      setP("paused");
    };
    document.addEventListener("visibilitychange", onHide);
    return () => { cancelAnimationFrame(raf); document.removeEventListener("visibilitychange", onHide); };
  }, [data, input, send]);

  // Keyboard: space / ↑ jump, ↓ duck
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (e.key === " " || e.key === "ArrowUp" || e.key === "w") {
        e.preventDefault();
        if (phaseRef.current === "ready") start(); else input(JUMP);
      } else if (e.key === "ArrowDown" || e.key === "s") { e.preventDefault(); input(DUCK); }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === " " || e.key === "ArrowUp" || e.key === "w") input(JUMP_UP);
      else if (e.key === "ArrowDown" || e.key === "s") input(DUCK_UP);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, [input, start]);

  // The play field: tap = jump (hold for higher), swipe down = duck
  const fieldDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    if (phaseRef.current === "ready") { start(); return; }
    if (phaseRef.current !== "running" || press.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    press.current = { id: e.pointerId, y: e.clientY, swiped: false };
    input(JUMP);
  };
  const fieldMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const p = press.current;
    if (!p || p.id !== e.pointerId || p.swiped) return;
    if (e.clientY - p.y > SWIPE_PX) { p.swiped = true; input(JUMP_UP); input(DUCK); }
  };
  const fieldUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const p = press.current;
    if (!p || p.id !== e.pointerId) return;
    press.current = null;
    input(p.swiped ? DUCK_UP : JUMP_UP);
  };

  const runNo = Math.min(3, runIdx + 1);
  const best = Math.max(progress.best, last?.m ?? 0);
  const left = 3 - runIdx;

  return <div className={styles.game}>
    <div className={styles.hud}>
      <span>{t.run(runNo)}</span>
      <strong className={styles.meters} aria-live="off" data-m={meters}>{t.meters(meters)}</strong>
      <span>{t.best} {t.meters(best)}</span>
    </div>
    <div className={styles.field} data-night={night ? "" : undefined}
      onPointerDown={fieldDown} onPointerMove={fieldMove} onPointerUp={fieldUp} onPointerCancel={fieldUp}
      onContextMenu={(e) => e.preventDefault()}>
      <canvas ref={canvasRef} width={W} height={H} className={styles.canvas} role="img" aria-label={t.canvas} />
      {phase === "ready" && <div className={styles.overlay}>
        <strong>{t.ready(runNo)}</strong>
        <span>{t.tapToStart}</span>
      </div>}
      {phase === "paused" && <div className={styles.overlay}>
        <strong>{t.paused}</strong>
        <button type="button" className={portal.primary} onClick={() => setP("running")}>{t.resume}</button>
      </div>}
      {phase === "over" && <div className={styles.overlay} role="status">
        {sending ? <span>{t.sending}</span> : failed ? <>
          <span>{t.sendFailed}</span>
          <button type="button" className={portal.primary} onClick={() => void send()}>{t.resend}</button>
        </> : last && <>
          <strong>{last.finished ? t.finished : t.crashed(last.m)}</strong>
          {left > 0
            ? <button type="button" className={portal.primary} onClick={() => setP("ready")}>{t.next(runIdx + 1)}</button>
            : <button type="button" className={portal.primary} onClick={onResults}>{t.seeResults}</button>}
        </>}
      </div>}
    </div>
    {note && <p className={styles.note} role="status">{note}</p>}
    {progress.runs.length > 0 && <ol className={styles.runs} aria-label={t.runs}>
      {progress.runs.map((r, i) => <li key={i} data-best={r.m === progress.best && r.m > 0 ? "" : undefined}>
        <span>{t.run(i + 1)}</span><strong>{t.meters(r.m)}</strong>
      </li>)}
    </ol>}
    {devAuto && <p className={styles.dev}>{t.devAuto}</p>}
  </div>;
}

/** The how-to example: one still frame, the runner jumping over a gift */
export function SnowRunExample() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current?.getContext("2d");
    if (!c) return;
    c.imageSmoothingEnabled = false;
    drawScene(c, {
      mm: 40_000, y: 900, ducking: false, grounded: false, frame: 0, crashed: false,
      course: [{ x: 40_100, kind: "gift" }, { x: 47_000, kind: "snowman" }, { x: 54_000, kind: "tree" }],
      dayMm: 700_000, finishMm: 2_000_000, t: 0, still: true,
    });
  }, []);
  return <canvas ref={ref} width={W} height={H} className={styles.canvas} role="img" aria-label={mn.snowrun.exampleLine} />;
}
