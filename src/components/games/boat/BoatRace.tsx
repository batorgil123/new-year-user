"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Curtain } from "@/components/portal/ShowSet";
import { formatNumber, getDevAnswer, type BoatData, type BoatMove, type BoatProgress, type MiniState } from "@/lib/games";
import { mn } from "@/locales/mn";
import { BoatEngine, LANE_COL, LETTER, NQ } from "./engine";
import styles from "./boat.module.css";

const t = mn.boat;
const wait = (ms: number) => new Promise((r) => window.setTimeout(r, ms));
/** Short screens (a phone on its side): the buttons float over the lake */
const SHORT = "(max-height: 520px)";

/**
 * The race (GAMES_SPEC §8.4). The engine rows and draws; this sends each gate to the
 * server, one at a time, and shows the question card, the points and the buttons.
 */
export default function BoatRace({ state, name, sound, onMove, onDone }: {
  state: MiniState;
  /** Shown under the boat; the rower is always Өвлийн өвгөн */
  name: string;
  sound: boolean;
  /** Sends one gate; null when the request failed */
  onMove: (move: BoatMove) => Promise<MiniState | null>;
  /** The crash or finish animation is over: show the results */
  onDone: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hudRef = useRef<HTMLDivElement>(null);
  const padRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<BoatEngine | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const latest = useRef({ onMove, onDone });
  useEffect(() => { latest.current = { onMove, onDone }; });

  const [progress, setProgress] = useState<BoatProgress>(state.progress as BoatProgress);
  /** The boat passed a question gate and the server has not answered yet */
  const [asking, setAsking] = useState<number | null>(null);
  const [keys, setKeys] = useState({ L: false, R: false });
  const [paused, setPaused] = useState(false);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const devLanes = getDevAnswer() ? state.devSolution?.lanes ?? null : null;

  /** One gate at a time; an early gate waits and goes again, a failed request retries. */
  const send = useCallback((move: BoatMove) => {
    const run = async () => {
      for (let tries = 0; tries < 12; tries++) {
        const s = await latest.current.onMove(move);
        if (!s) { await wait(900); continue; }
        if (s.move?.outcome === "early") { await wait((s.move.waitMs ?? 300) + 60); continue; }
        return s;
      }
      return null;
    };
    const next = queue.current.then(run, run);
    queue.current = next;
    return next;
  }, []);

  useEffect(() => {
    // Inside the show frame, so its colours and fonts apply; fixed to the screen
    const frame = window.setTimeout(() => setHost(document.querySelector("main") ?? document.body), 0);
    return () => window.clearTimeout(frame);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!host || !canvas) return;
    const data = state.data as BoatData;
    const first = state.progress as BoatProgress;
    const lost = () => { engine.stop(); latest.current.onDone(); };
    const engine = new BoatEngine(canvas, data.physics, {
      onQuestionGate: (i) => {
        setAsking(i);
        void send({ gate: "q", i }).then((s) => {
          setAsking(null);
          const p = s?.progress as BoatProgress | undefined;
          if (!p) return lost();
          setProgress(p);
          if (p.questions[i]) engine.setQuestion(i, p.questions[i]);
        });
      },
      onAnswerGate: (i, lane, offset) => {
        void send({ gate: "a", i, lane, offset }).then((s) => {
          const p = s?.progress as BoatProgress | undefined;
          const gate = p?.gates[i];
          if (!p || !gate) return lost();
          setProgress(p);
          engine.resolveAnswer(i, gate);
        });
      },
      onDone: () => latest.current.onDone(),
    });
    engine.name = name;
    first.questions.forEach((q, i) => engine.setQuestion(i, q));
    engineRef.current = engine;

    const fit = () => {
      const short = window.matchMedia(SHORT).matches;
      const hud = hudRef.current, pad = padRef.current;
      const top = hud ? hud.offsetTop + hud.offsetHeight + 6 : 0;
      // On a short screen the buttons sit over the lake corners; keep room for the name label
      engine.resize(top, short || !pad ? 22 : pad.offsetHeight);
    };
    const ro = new ResizeObserver(fit);
    [canvas, hudRef.current, padRef.current].forEach((el) => el && ro.observe(el));
    fit();

    if (first.revealed > first.gates.length) {
      // Reloaded after a question showed: that gate counts as wrong (§8.4)
      engine.stop();
      void send({ gate: "skip", i: first.gates.length }).then(() => latest.current.onDone());
    } else {
      engine.start(first.gates.length);
    }
    return () => { ro.disconnect(); engine.destroy(); engineRef.current = null; };
    // The engine lives for the whole race; later state arrives through `send`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [host]);

  useEffect(() => { if (engineRef.current) engineRef.current.sound = sound; }, [sound, host]);
  useEffect(() => { engineRef.current?.setDevLanes(devLanes); }, [devLanes, host]);
  useEffect(() => { engineRef.current?.setKeys(keys.L, keys.R); }, [keys]);

  // Pause when the app goes to the background; no other pause
  useEffect(() => {
    const hide = () => {
      if (!document.hidden) return;
      engineRef.current?.pause();
      setKeys({ L: false, R: false });
      setPaused(true);
    };
    const release = () => setKeys({ L: false, R: false });
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("blur", release);
    return () => { document.removeEventListener("visibilitychange", hide); window.removeEventListener("blur", release); };
  }, []);

  // Desktop keys: A / ← and L / →
  useEffect(() => {
    const side = (e: KeyboardEvent) =>
      e.code === "KeyA" || e.code === "ArrowLeft" ? "L" : e.code === "KeyL" || e.code === "ArrowRight" ? "R" : null;
    const down = (e: KeyboardEvent) => { const k = side(e); if (!k) return; e.preventDefault(); setKeys((s) => (s[k] ? s : { ...s, [k]: true })); };
    const up = (e: KeyboardEvent) => { const k = side(e); if (!k) return; setKeys((s) => ({ ...s, [k]: false })); };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => { window.removeEventListener("keydown", down); window.removeEventListener("keyup", up); };
  }, []);

  function resume() {
    setPaused(false);
    engineRef.current?.play();
  }

  const hold = (k: "L" | "R") => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      setKeys((s) => ({ ...s, [k]: true }));
    },
    onPointerUp: () => setKeys((s) => ({ ...s, [k]: false })),
    onPointerCancel: () => setKeys((s) => ({ ...s, [k]: false })),
    onLostPointerCapture: () => setKeys((s) => ({ ...s, [k]: false })),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  // The card shows the open question, or the one just missed with its correct answer
  const answered = progress.gates.length;
  const last = progress.gates[answered - 1];
  const missed = last && !last.correct ? answered - 1 : null;
  const open = progress.revealed > answered ? answered : null;
  const shown = missed ?? open;
  const q = shown !== null ? progress.questions[shown] : undefined;
  const current = Math.min(answered, NQ - 1);

  if (!host) return null;
  return createPortal(<div className={styles.race} role="application" aria-label={mn.boat.question(current + 1)}>
    <canvas ref={canvasRef} className={styles.canvas} aria-hidden="true" />

    <div ref={hudRef} className={styles.hud}>
      <section className={styles.qCard} aria-live="polite">
        {q && shown !== null ? <>
          <p className={styles.qKicker}>{t.question(shown + 1)}</p>
          <p className={styles.qText}>{q.q}</p>
          <ol className={styles.answers}>
            {q.answers.map((a, i) => {
              const result = shown === missed ? (i === last?.correctLane ? "correct" : i === last?.lane ? "wrong" : "off") : undefined;
              return <li key={i} className={styles.answer} data-result={result}
                data-dev={devLanes && shown === open && devLanes[shown] === i ? "" : undefined}
                aria-label={`${t.lane(LETTER[i])}: ${a}`}>
                <span className={styles.letter} style={{ background: LANE_COL[i] }}>{LETTER[i]}</span>
                <span className={styles.answerText}>{a}</span>
              </li>;
            })}
          </ol>
        </> : <p className={styles.approach}>{asking !== null ? t.loading : t.approaching(current + 1)}</p>}
      </section>

      <div className={styles.strip}>
        <span className={styles.points} aria-label={t.points}><small>{t.points}</small>{formatNumber(progress.score)}</span>
        <ol className={styles.steps} aria-label={t.progress}>
          {Array.from({ length: NQ }, (_, i) => {
            const g = progress.gates[i];
            const s = g ? (g.correct ? "done" : "wrong") : i === answered && missed === null ? "now" : "todo";
            return <li key={i} data-s={s} />;
          })}
        </ol>
      </div>
    </div>

    <div ref={padRef} className={styles.pad}>
      <button type="button" className={styles.steer} data-on={keys.L || undefined} aria-label={t.left} {...hold("L")}>◀</button>
      <p className={styles.keysHint}>{t.keys}</p>
      <button type="button" className={styles.steer} data-on={keys.R || undefined} aria-label={t.right} {...hold("R")}>▶</button>
    </div>

    {paused && <div className={styles.paused} role="dialog" aria-modal="true" aria-labelledby="boat-paused">
      <div className={styles.pausedCard}>
        <h2 id="boat-paused">{t.paused}</h2>
        <p>{t.pausedLine}</p>
        <button className={styles.resume} onClick={resume} autoFocus>{t.resume}</button>
      </div>
    </div>}

    <Curtain phase="open" />
  </div>, host);
}
