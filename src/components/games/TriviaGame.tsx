"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import PixelIcon from "@/components/city/PixelIcon";
import { Applause } from "@/components/portal/ShowSet";
import {
  formatNumber, getDevAnswer, refreshGames, triviaAnswer, triviaNext, triviaStart, triviaState,
  type TriviaAnswered, type TriviaState,
} from "@/lib/games";
import { dateLabel, mn } from "@/locales/mn";
import portal from "@/components/portal/new-year.module.css";
import styles from "./games.module.css";

const t = mn.trivia;
const LETTERS = ["A", "B", "C", "D"];
/** The server times a question out 1 s after its deadline */
const GRACE_MS = 1100;

/** Seconds left on the server's clock for the open question. */
function useCountdown(state: TriviaState | null, offset: number, onExpired: () => void) {
  const [msLeft, setMsLeft] = useState(20_000);
  const expired = useRef(onExpired);
  useEffect(() => { expired.current = onExpired; });
  const deadline = state?.phase === "question" ? state.question?.deadline : undefined;
  useEffect(() => {
    if (!deadline) return;
    let fired = false;
    const tick = () => {
      const left = Date.parse(deadline) - (Date.now() + offset);
      setMsLeft(Math.max(0, left));
      if (left < -GRACE_MS && !fired) { fired = true; expired.current(); }
    };
    tick();
    const timer = window.setInterval(tick, 100);
    return () => window.clearInterval(timer);
  }, [deadline, offset]);
  return msLeft;
}

function Choices({ options, chosen, correct, answerSlot, disabled, onPick }: {
  options: string[]; chosen?: number | null; correct?: number | null; answerSlot?: number;
  disabled: boolean; onPick?: (slot: number) => void;
}) {
  return <div className={styles.choices}>
    {options.map((option, slot) => {
      const result = correct === undefined ? undefined
        : slot === correct ? "right" : slot === chosen ? "wrong" : "dim";
      return <button key={slot} disabled={disabled} onClick={() => onPick?.(slot)} data-result={result}
        data-dev-answer={answerSlot === slot ? "" : undefined}>
        <span aria-hidden="true">{LETTERS[slot]}</span>{option}
        {answerSlot === slot && <em className={styles.devAnswer}>{t.devAnswer}</em>}
      </button>;
    })}
  </div>;
}

function Verdict({ a }: { a: TriviaAnswered }) {
  return <p className={styles.verdict} data-result={a.correct ? "right" : "wrong"} role="status">
    <strong>{a.correct ? t.correct : a.timedOut ? t.timeout : t.wrong}</strong>
    {a.correct && <span>{t.plus(formatNumber(a.points))}</span>}
  </p>;
}

export default function TriviaGame({ token, onClose, onOpenBoard }: {
  token: string; onClose: () => void; onOpenBoard: () => void;
}) {
  const [state, setState] = useState<TriviaState | null>(null);
  const [offset, setOffset] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // When the 3rd answer (or time-out) ends the game, show its result before the results screen
  const [justFinished, setJustFinished] = useState(false);
  const phase = useRef<TriviaState["phase"] | null>(null);

  const apply = useCallback((s: TriviaState) => {
    if (phase.current === "question" && s.phase === "done") setJustFinished(true);
    phase.current = s.phase;
    setState(s);
    // Server clock (dev override included) minus this device's clock
    setOffset(Date.parse(s.serverNow) - Date.now());
    setError("");
  }, []);

  const run = useCallback(async (call: () => Promise<TriviaState>) => {
    setBusy(true);
    try { apply(await call()); } catch (e) { setError(e instanceof Error && e.message ? e.message : t.error); }
    finally { setBusy(false); }
  }, [apply]);

  useEffect(() => {
    const first = window.setTimeout(() => void run(() => triviaState(token)), 0);
    return () => window.clearTimeout(first);
  }, [run, token]);

  const msLeft = useCountdown(state, offset, () => void run(() => triviaState(token)));

  function close() { refreshGames(); onClose(); }

  const q = state?.question;
  const last = state?.answered?.at(-1);
  const results = state?.results;
  const secondsLeft = Math.ceil(msLeft / 1000);

  let body: React.ReactNode = <div className={styles.card} aria-busy="true"><div className={styles.skeleton} /></div>;

  if (state?.phase === "off") body = <section className={styles.card}>
    <h2 className={styles.title}>{t.offTitle}</h2>
    <p className={styles.line}>{state.nextDay ? t.offNext(dateLabel(state.nextDay)) : t.offOver}</p>
    <button className={portal.secondary} onClick={close}>{t.close}</button>
  </section>;

  if (state?.phase === "intro") body = <section className={styles.card}>
    <ol className={styles.rules}>{t.rules.map((r, i) => <li key={i}><span>{i + 1}</span>{r}</li>)}</ol>
    {state.ready
      ? <button className={portal.primary} disabled={busy} onClick={() => void run(() => triviaStart(token))}>{t.start}</button>
      : <p className={styles.line}>{t.notReady}</p>}
  </section>;

  if (state?.phase === "question" && q) body = <section className={styles.card}>
    <div className={styles.qHead}>
      <span className={portal.kicker}>{t.progress(q.position, state.total)}</span>
      <span className={styles.timerNum} data-low={secondsLeft <= 5 ? "" : undefined} role="timer" aria-label={t.seconds(secondsLeft)}>{secondsLeft}</span>
    </div>
    <div className={styles.timerBar} aria-hidden="true"><i style={{ transform: `scaleX(${msLeft / 20_000})` }} /></div>
    <h2 className={styles.question}>{q.text}</h2>
    <Choices options={q.options} disabled={busy || msLeft <= 0} answerSlot={getDevAnswer() ? q.devAnswerSlot : undefined}
      onPick={(slot) => void run(() => triviaAnswer(token, q.position, slot))} />
  </section>;

  const lastResult = last && (state?.phase === "answered" || (state?.phase === "done" && justFinished));
  if (lastResult && last && state) body = <section className={styles.card}>
    <div className={styles.qHead}><span className={portal.kicker}>{t.progress(last.position, state.total)}</span></div>
    <h2 className={styles.question}>{last.text}</h2>
    <Choices options={last.options} chosen={last.chosenSlot} correct={last.correctSlot} disabled />
    <Verdict a={last} />
    {state.phase === "answered"
      ? <button className={portal.primary} disabled={busy} onClick={() => void run(() => triviaNext(token))}>{t.next}</button>
      : <button className={portal.primary} onClick={() => setJustFinished(false)}>{t.seeResults}</button>}
  </section>;

  if (state?.phase === "done" && results && !lastResult) body = <section className={styles.card} data-results>
    {results.correct === state.total && <Applause label={t.bravo} />}
    <p className={portal.kicker}>{t.resultsTitle}</p>
    <div className={styles.resultNums}>
      <div><strong>{t.correctCount(results.correct, state.total)}</strong></div>
      <div><strong>{formatNumber(results.score)}</strong><span>{mn.board.cols.points}</span></div>
    </div>
    {results.rankAfter !== null && <p className={styles.rankChange}>
      {results.rankBefore !== null ? t.rankChange(results.rankBefore, results.rankAfter) : t.rankNow(results.rankAfter)}
    </p>}
    <ol className={styles.recap}>{state.answered?.map((a) => <li key={a.position} data-result={a.correct ? "right" : "wrong"}>
      <span aria-hidden="true">{a.correct ? "✓" : "✗"}</span>
      <span>{a.text}</span>
      <b>{a.correct ? t.plus(formatNumber(a.points)) : a.timedOut ? t.timeout : t.wrong}</b>
    </li>)}</ol>
    {results.expired && <p className={styles.line}>{t.expired}</p>}
    <p className={styles.line}>{t.tomorrow}</p>
    <div className={styles.stack}>
      <button className={portal.primary} onClick={() => { refreshGames(); onOpenBoard(); }}>{mn.board.title}</button>
      <button className={portal.secondary} onClick={close}>{t.close}</button>
    </div>
  </section>;

  return <>
    <div className={portal.screenBackdrop} aria-hidden="true" />
    <section className={portal.screen} aria-labelledby="trivia-title">
      <div className={portal.screenInner}>
        <header className={portal.screenHead}>
          <button className={portal.iconBtn} aria-label={mn.board.back} onClick={close}><PixelIcon name="back" size={18} /></button>
          <div>
            <p className={portal.kicker}>{t.kicker}{state?.sample && <span className={styles.sampleTag}>{t.sample}</span>}</p>
            <h1 id="trivia-title">{t.title}</h1>
          </div>
        </header>
        {body}
        {error && <div className={styles.card}>
          <p role="alert">{error}</p>
          <button className={portal.secondary} onClick={() => void run(() => triviaState(token))}>{t.retry}</button>
        </div>}
      </div>
    </section>
  </>;
}
