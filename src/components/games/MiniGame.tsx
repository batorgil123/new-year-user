"use client";

import { useCallback, useEffect, useState } from "react";
import PixelIcon from "@/components/city/PixelIcon";
import { useCity } from "@/components/portal/CityShell";
import { useSession } from "@/components/portal/SessionProvider";
import { Applause } from "@/components/portal/ShowSet";
import {
  formatNumber, getDevAnswer, miniMove, miniStart, miniState, miniSubmit, refreshGames,
  type BoatMove, type BoatProgress,
  type ConnectionsData, type ConnectionsProgress, type MiniState,
  type SnowRunData, type SnowRunProgress, type UnblockMove, type UnblockPuzzle, type WhackData, type WhackProgress,
} from "@/lib/games";
import { gameNames, mn } from "@/locales/mn";
import portal from "@/components/portal/new-year.module.css";
import BoatExample from "./boat/BoatExample";
import BoatRace from "./boat/BoatRace";
import { LETTER } from "./boat/engine";
import Connections, { GroupBar, Mistakes } from "./Connections";
import Unblock, { ParkingLot, UnblockExample, replay } from "./Unblock";
import Whack, { WhackExample } from "./whack/Whack";
import SnowRun, { SnowRunExample } from "./snowrun/SnowRun";
import { runPoints } from "./snowrun/sim";
import styles from "./games.module.css";

const t = mn.mini;
const MAX_BONUS = 400;

const clock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** Counts up from the server's start time (dev clock included). */
function Elapsed({ startedAt, offset, className = styles.timerNum }: { startedAt: string; offset: number; className?: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, []);
  return <span className={className} role="timer" aria-label={t.elapsed}>{clock(now + offset - Date.parse(startedAt))}</span>;
}

function HowTo({ game }: { game: string }) {
  if (game === "connections") return <>
    <ol className={styles.rules}>{mn.connections.rules.map((r, i) => <li key={i}><span>{i + 1}</span>{r}</li>)}</ol>
    <div className={styles.example}>
      <span className={portal.kicker}>{t.example}</span>
      <GroupBar group={{ ...mn.connections.example, level: 1 }} />
      <p className={styles.line}>{mn.connections.exampleLine}</p>
    </div>
  </>;
  if (game === "boat") return <>
    <ol className={styles.rules}>{mn.boat.rules.map((r, i) => <li key={i}><span>{i + 1}</span>{r}</li>)}</ol>
    <div className={styles.example}>
      <span className={portal.kicker}>{t.example}</span>
      <BoatExample />
      <p className={styles.line}>{mn.boat.exampleLine}</p>
    </div>
  </>;
  if (game === "unblock") return <>
    <ol className={styles.rules}>{mn.unblock.rules.map((r, i) => <li key={i}><span>{i + 1}</span>{r}</li>)}</ol>
    <div className={styles.example}>
      <span className={portal.kicker}>{t.example}</span>
      <UnblockExample />
      <p className={styles.line}>{mn.unblock.exampleLine}</p>
    </div>
  </>;
  if (game === "whack") return <>
    <ol className={styles.rules}>{mn.whack.rules.map((r, i) => <li key={i}><span>{i + 1}</span>{r}</li>)}</ol>
    <div className={styles.example}>
      <span className={portal.kicker}>{t.example}</span>
      <WhackExample />
      <p className={styles.line}>{mn.whack.exampleLine}</p>
    </div>
  </>;
  if (game !== "snowrun") return null;
  return <>
    <ol className={styles.rules}>{mn.snowrun.rules.map((r, i) => <li key={i}><span>{i + 1}</span>{r}</li>)}</ol>
    <div className={styles.example}>
      <span className={portal.kicker}>{t.example}</span>
      <SnowRunExample />
      <p className={styles.line}>{mn.snowrun.exampleLine}</p>
    </div>
  </>;
}

/** The line under the score: what it is made of, or how far the player got. */
function summary(game: string, state: MiniState, results: NonNullable<MiniState["results"]>) {
  const finish = formatNumber(results.score - results.bonus);
  const bonus = formatNumber(results.bonus);
  if (game === "connections") {
    return results.solved ? mn.connections.breakdown(finish, bonus)
      : mn.connections.partial((state.progress as ConnectionsProgress | undefined)?.found.length ?? 0);
  }
  if (game === "unblock") {
    const moves = (state.submission as UnblockMove[] | undefined) ?? [];
    // Consecutive slides of one vehicle are one move, as the server counts them
    const count = moves.filter((m, i) => i === 0 || m.v !== moves[i - 1].v).length;
    return mn.unblock.breakdown(finish, bonus, count, (state.data as UnblockPuzzle).shortest);
  }
  if (game === "boat") {
    const boat = state.progress as BoatProgress | undefined;
    const gates = boat?.gates ?? [];
    const correct = gates.filter((g) => g.correct).length;
    const miss = gates.findIndex((g) => !g.correct);
    const lines = [mn.boat.breakdown(correct, correct === gates.length && gates.length === 7)];
    if (miss >= 0) {
      const g = gates[miss], q = boat?.questions[miss];
      if (g.lane === null) lines.push(mn.boat.skipped);
      else if (q && g.correctLane !== undefined) lines.push(mn.boat.crashed(miss + 1, LETTER[g.correctLane], q.answers[g.correctLane]));
    }
    return lines.join(" · ");
  }
  if (game === "snowrun") {
    const best = (state.progress as SnowRunProgress | undefined)?.best ?? 0;
    return mn.snowrun.breakdown(best, runPoints(best * 1000));
  }
  if (game === "whack") {
    const p = state.progress as WhackProgress | undefined;
    return p?.round ? mn.whack.collected(Math.max(0, p.round.earned), p.max) : mn.whack.collected(0, p?.max ?? 0);
  }
  return t.breakdown(finish, bonus);
}

export default function MiniGame({ token, onClose, onOpenBoard }: {
  token: string; onClose: () => void; onOpenBoard: () => void;
}) {
  const [state, setState] = useState<MiniState | null>(null);
  const [offset, setOffset] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // Bumped by "retry": remounts the board so the same solution can be sent again
  const [retryKey, setRetryKey] = useState(0);

  const run = useCallback(async (call: () => Promise<MiniState>) => {
    setBusy(true);
    try {
      const s = await call();
      setState(s);
      setOffset(Date.parse(s.serverNow) - Date.now());
      setError("");
      return s;
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : t.error);
      return null;
    } finally { setBusy(false); }
  }, []);

  useEffect(() => {
    const first = window.setTimeout(() => void run(() => miniState(token)), 0);
    return () => window.clearTimeout(first);
  }, [run, token]);

  // Per player and day, so a refresh keeps the board
  const storageKey = `mcstnMini:${state?.day}:${token.slice(-12)}`;
  const onSolved = useCallback((solution: UnblockMove[]) => {
    void run(() => miniSubmit(token, solution));
  }, [run, token]);
  const onGuess = useCallback((move: unknown) => run(() => miniMove(token, move)), [run, token]);
  /** Snow run and whack: the last reply already says "done"; keep the game on screen until «Дүнгээ харах» */
  const [runHeld, setRunHeld] = useState(false);
  const onRunSent = useCallback((move: unknown) => { setRunHeld(true); return onGuess(move); }, [onGuess]);
  // Whack: the round's start goes quietly too; after a reload it ends the lost round
  const onWhackBegin = useCallback(async () => {
    try {
      const s = await miniMove(token, { begin: true });
      setState(s);
      setOffset(Date.parse(s.serverNow) - Date.now());
      return s;
    } catch { return null; }
  }, [token]);
  // Snow run: a run's start goes quietly (a failure only means a reload can't be caught)
  const onRunBegin = useCallback(async (k: number) => {
    try {
      const s = await miniMove(token, { run: k, begin: true });
      setState(s);
      setOffset(Date.parse(s.serverNow) - Date.now());
      return s;
    } catch { return null; }
  }, [token]);

  // Завь ба бодлого (§8.4): how-to → start → race overlay → results
  const { session } = useSession();
  const { sound } = useCity();
  /** The last gate's reply already says "done": keep the race up until its animation ends */
  const [raceHeld, setRaceHeld] = useState(false);
  /** The race closed while the server still says playing (the connection was lost) */
  const [raceOff, setRaceOff] = useState(false);
  const onBoatMove = useCallback((move: BoatMove) => {
    setRaceHeld(true);
    return run(() => miniMove(token, move));
  }, [run, token]);
  const onBoatDone = useCallback(() => {
    setRaceHeld(false);
    setRaceOff(true);
    void run(() => miniState(token));
  }, [run, token]);

  useEffect(() => {
    if (state?.phase === "done") { try { localStorage.removeItem(storageKey); } catch { /* storage closed */ } }
  }, [state?.phase, storageKey]);

  function close() { refreshGames(); onClose(); }

  const game = state?.game ?? "snowrun";
  const results = state?.results;
  let body: React.ReactNode = <div className={styles.card} aria-busy="true"><div className={styles.skeleton} /></div>;

  if (state?.phase === "off") body = <section className={styles.card}>
    <p className={styles.line}>{t.off}</p>
    <button className={portal.secondary} onClick={close}>{t.close}</button>
  </section>;

  if (state?.phase === "intro") body = <section className={styles.card}>
    <h2 className={styles.title}>{t.howTo}</h2>
    <HowTo game={game} />
    {state.ready === false && <p className={styles.line}>{t.notReady}</p>}
    <button className={portal.primary} disabled={busy || state.ready === false}
      onClick={() => { setRaceOff(false); void run(() => miniStart(token)); }}>{t.start}</button>
  </section>;

  const racing = game === "boat" && !!state?.data && !raceOff && (state.phase === "playing" || (state.phase === "done" && raceHeld));
  if (racing && state) body = <>
    <div className={styles.card} aria-busy="true"><div className={styles.skeleton} /></div>
    <BoatRace state={state} name={session?.user.name ?? ""} sound={sound}
      onMove={onBoatMove} onDone={onBoatDone} />
  </>;
  if (game === "boat" && raceOff && state?.phase === "playing") body = <section className={styles.card}>
    <p className={styles.line}>{mn.boat.lost}</p>
    <button className={portal.primary} disabled={busy} onClick={() => setRaceOff(false)}>{mn.boat.resume}</button>
  </section>;

  // Each game reads its own progress shape
  const linked = state?.progress as ConnectionsProgress | undefined;

  if (state?.phase === "playing" && game === "unblock" && state.data && state.startedAt) body = <section className={styles.card}>
    <Unblock key={retryKey} puzzle={state.data as UnblockPuzzle} storageKey={storageKey} busy={busy}
      timer={<Elapsed startedAt={state.startedAt} offset={offset} className="" />}
      rejected={state.check?.ok === false} devPath={getDevAnswer() ? state.devSolution?.path : undefined} onSolved={onSolved} />
  </section>;

  if (state?.phase === "playing" && game === "connections" && state.data && linked) body = <section className={styles.card}>
    <div className={styles.qHead}>
      <span className={portal.kicker}>{mn.connections.mistakesLeft}</span>
      <Mistakes progress={linked} />
    </div>
    <Connections data={state.data as ConnectionsData} progress={linked} busy={busy} onGuess={onGuess}
      devGroups={getDevAnswer() ? state.devSolution?.groups : undefined} />
  </section>;

  const whacking = game === "whack" && (state?.phase === "playing" || (state?.phase === "done" && runHeld));
  if (whacking && state?.data && state.progress) body = <section className={styles.card}>
    <Whack key={state.day} data={state.data as WhackData} progress={state.progress as WhackProgress} sound={sound}
      devAuto={getDevAnswer() && !!state.devSolution} onBegin={onWhackBegin} onRound={onRunSent} onResults={() => setRunHeld(false)} />
  </section>;

  const running = game === "snowrun" && (state?.phase === "playing" || (state?.phase === "done" && runHeld));
  if (running && state?.data && state.progress) body = <section className={styles.card}>
    <SnowRun key={state.day} data={state.data as SnowRunData} progress={state.progress as SnowRunProgress}
      devAuto={getDevAnswer() && !!state.devSolution} onBegin={onRunBegin} onRun={onRunSent} onResults={() => setRunHeld(false)} />
  </section>;

  if (state?.phase === "done" && results && !racing && !running && !whacking) body = <section className={styles.card} data-results>
    {results.bonus === MAX_BONUS && <Applause label={mn.trivia.bravo} />}
    <p className={portal.kicker}>{results.expired ? t.resultsTitle : game === "snowrun" ? `${mn.snowrun.allRuns} · ${t.resultsTitle}` : game === "whack" ? `${mn.whack.timeUp} · ${t.resultsTitle}` : results.solved ? `${t.solved} · ${t.resultsTitle}` : t.over}</p>
    <div className={styles.resultNums}>
      <div><strong>{results.durationMs === null ? "–" : clock(results.durationMs)}</strong><span>{t.time}</span></div>
      <div><strong>{formatNumber(results.score)}</strong><span>{t.points}</span></div>
    </div>
    {!results.expired && <p className={styles.line} style={{ textAlign: "center" }}>
      {summary(game, state, results)}
    </p>}
    {results.rankAfter !== null && <p className={styles.rankChange}>
      {results.rankBefore !== null ? mn.trivia.rankChange(results.rankBefore, results.rankAfter) : mn.trivia.rankNow(results.rankAfter)}
    </p>}
    {game === "connections" && linked && <div className={styles.stack}>
      {linked.found.map((g) => <GroupBar key={g.title} group={g} />)}
      {linked.missed.map((g) => <GroupBar key={g.title} group={g} missed />)}
    </div>}
    {game === "whack" && (state.progress as WhackProgress | undefined)?.round && (() => {
      const r = (state.progress as WhackProgress).round!;
      return <p className={styles.line} style={{ textAlign: "center" }}>{mn.whack.breakdown(r.snowmen, r.gold, r.gifts)}</p>;
    })()}
    {game === "unblock" && state.data && state.submission && <ParkingLot puzzle={state.data as UnblockPuzzle}
      pos={replay(state.data as UnblockPuzzle, state.submission as UnblockMove[])} out small />}
    {game === "snowrun" && <ol className={styles.runList} aria-label={mn.snowrun.runs}>
      {((state.progress as SnowRunProgress | undefined)?.runs ?? []).map((r, i) => <li key={i}>
        <span>{mn.snowrun.run(i + 1)}</span><strong>{mn.snowrun.meters(r.m)}</strong>
      </li>)}
    </ol>}
    <p className={styles.line}>{mn.trivia.tomorrow}</p>
    <div className={styles.stack}>
      <button className={portal.primary} onClick={() => { refreshGames(); onOpenBoard(); }}>{mn.board.title}</button>
      <button className={portal.secondary} onClick={close}>{t.close}</button>
    </div>
  </section>;

  return <>
    <div className={portal.screenBackdrop} aria-hidden="true" />
    <section className={portal.screen} aria-labelledby="mini-title">
      <div className={portal.screenInner}>
        <header className={portal.screenHead}>
          <button className={portal.iconBtn} aria-label={mn.board.back} onClick={close}><PixelIcon name="back" size={18} /></button>
          <div>
            <p className={portal.kicker}>{t.kicker}{state?.sample && <span className={styles.sampleTag}>{t.sample}</span>}</p>
            <h1 id="mini-title">{gameNames[game]}</h1>
          </div>
        </header>
        {body}
        {error && <div className={styles.card}>
          <p role="alert">{error}</p>
          <button className={portal.secondary} onClick={() => { setRetryKey((k) => k + 1); void run(() => miniState(token)); }}>{t.retry}</button>
        </div>}
      </div>
    </section>
  </>;
}
