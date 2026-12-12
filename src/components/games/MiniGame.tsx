"use client";

import { useCallback, useEffect, useState } from "react";
import PixelIcon from "@/components/city/PixelIcon";
import { useCity } from "@/components/portal/CityShell";
import { useSession } from "@/components/portal/SessionProvider";
import { Applause } from "@/components/portal/ShowSet";
import {
  formatNumber, getDevAnswer, miniMove, miniStart, miniState, miniSubmit, refreshGames,
  type BoatMove, type BoatProgress,
  type ConnectionsData, type ConnectionsProgress, type DominoPlacement, type DominoPuzzle, type MiniState,
  type UnblockMove, type UnblockPuzzle, type WordGuessProgress,
} from "@/lib/games";
import { gameNames, mn } from "@/locales/mn";
import portal from "@/components/portal/new-year.module.css";
import AvatarPick, { savedAvatar } from "./boat/AvatarPick";
import BoatExample from "./boat/BoatExample";
import BoatRace from "./boat/BoatRace";
import { LETTER } from "./boat/engine";
import Connections, { GroupBar, Mistakes } from "./Connections";
import Dominoes, { DominoBoard } from "./Dominoes";
import Unblock, { ParkingLot, UnblockExample, replay } from "./Unblock";
import WordGuess, { ExampleRow, WordBoard } from "./WordGuess";
import dom from "./dominoes.module.css";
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

// The how-to-play example: one region "7", one domino 3–4 in it
const example: DominoPuzzle = {
  rows: 1, cols: 2, cells: [[0, 0], [0, 1]],
  regions: [{ cells: [0, 1], rule: { kind: "sum", n: 7 } }], dominoes: [[3, 4]],
};

function HowTo({ game }: { game: string }) {
  if (game === "connections") return <>
    <ol className={styles.rules}>{mn.connections.rules.map((r, i) => <li key={i}><span>{i + 1}</span>{r}</li>)}</ol>
    <div className={dom.example}>
      <span className={portal.kicker}>{t.example}</span>
      <GroupBar group={{ ...mn.connections.example, level: 1 }} />
      <p className={styles.line}>{mn.connections.exampleLine}</p>
    </div>
  </>;
  if (game === "boat") return <>
    <ol className={styles.rules}>{mn.boat.rules.map((r, i) => <li key={i}><span>{i + 1}</span>{r}</li>)}</ol>
    <div className={dom.example}>
      <span className={portal.kicker}>{t.example}</span>
      <BoatExample />
      <p className={styles.line}>{mn.boat.exampleLine}</p>
    </div>
  </>;
  if (game === "unblock") return <>
    <ol className={styles.rules}>{mn.unblock.rules.map((r, i) => <li key={i}><span>{i + 1}</span>{r}</li>)}</ol>
    <div className={dom.example}>
      <span className={portal.kicker}>{t.example}</span>
      <UnblockExample />
      <p className={styles.line}>{mn.unblock.exampleLine}</p>
    </div>
  </>;
  if (game === "wordguess") return <>
    <ol className={styles.rules}>{mn.wordguess.rules.map((r, i) => <li key={i}><span>{i + 1}</span>{r}</li>)}</ol>
    <div className={dom.example}>
      <span className={portal.kicker}>{t.example}</span>
      <ExampleRow />
      <p className={styles.line}>{mn.wordguess.exampleLine}</p>
    </div>
  </>;
  if (game !== "dominoes") return null;
  return <>
    <ol className={styles.rules}>{mn.dominoes.rules.map((r, i) => <li key={i}><span>{i + 1}</span>{r}</li>)}</ol>
    <div className={dom.example}>
      <span className={portal.kicker}>{t.example}</span>
      <DominoBoard puzzle={example} spots={[{ a: 0, b: 1 }]} />
      <p className={styles.line}>{mn.dominoes.exampleLine}</p>
    </div>
    <dl className={dom.legend}>{mn.dominoes.legend.map(([k, v]) => <div key={k} style={{ display: "contents" }}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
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
  if (game === "wordguess") {
    const word = (state.progress as WordGuessProgress | undefined)?.word ?? "";
    return results.solved ? mn.wordguess.breakdown(finish, bonus) : mn.wordguess.answer(word);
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
  const onSolved = useCallback((solution: DominoPlacement[] | UnblockMove[]) => {
    void run(() => miniSubmit(token, solution));
  }, [run, token]);
  const onGuess = useCallback((move: unknown) => run(() => miniMove(token, move)), [run, token]);

  // Boat race (§8.4): how-to → avatar pick → start → race overlay → results
  const { session } = useSession();
  const { sound } = useCity();
  const userId = session?.user.id ?? "";
  const [picking, setPicking] = useState(false);
  const [avatar, setAvatar] = useState<number | null>(null);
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

  const game = state?.game ?? "dominoes";
  const results = state?.results;
  let body: React.ReactNode = <div className={styles.card} aria-busy="true"><div className={styles.skeleton} /></div>;

  if (state?.phase === "off") body = <section className={styles.card}>
    <p className={styles.line}>{t.off}</p>
    <button className={portal.secondary} onClick={close}>{t.close}</button>
  </section>;

  if (state?.phase === "intro") body = game === "boat" && picking ? <section className={styles.card}>
    <AvatarPick userId={userId} busy={busy} onConfirm={(av) => { setAvatar(av); setRaceOff(false); void run(() => miniStart(token)); }} />
  </section> : <section className={styles.card}>
    <h2 className={styles.title}>{t.howTo}</h2>
    <HowTo game={game} />
    {state.ready === false && <p className={styles.line}>{t.notReady}</p>}
    <button className={portal.primary} disabled={busy || state.ready === false}
      onClick={() => (game === "boat" ? setPicking(true) : void run(() => miniStart(token)))}>{game === "boat" ? mn.boat.next : t.start}</button>
  </section>;

  const racing = game === "boat" && !!state?.data && !raceOff && (state.phase === "playing" || (state.phase === "done" && raceHeld));
  if (racing && state) body = <>
    <div className={styles.card} aria-busy="true"><div className={styles.skeleton} /></div>
    <BoatRace state={state} avatar={avatar ?? savedAvatar(userId)} name={session?.user.name ?? ""} sound={sound}
      onMove={onBoatMove} onDone={onBoatDone} />
  </>;
  if (game === "boat" && raceOff && state?.phase === "playing") body = <section className={styles.card}>
    <p className={styles.line}>{mn.boat.lost}</p>
    <button className={portal.primary} disabled={busy} onClick={() => setRaceOff(false)}>{mn.boat.resume}</button>
  </section>;

  // Each game reads its own progress shape
  const linked = state?.progress as ConnectionsProgress | undefined;
  const guessed = state?.progress as WordGuessProgress | undefined;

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

  if (state?.phase === "playing" && game === "wordguess" && state.data && guessed) body = <section className={styles.card}>
    <WordGuess progress={guessed} busy={busy} onGuess={onGuess}
      devWord={getDevAnswer() ? state.devSolution?.word : undefined} />
  </section>;

  if (state?.phase === "playing" && game === "dominoes" && state.data && state.startedAt) body = <section className={styles.card}>
    <div className={styles.qHead}>
      <span className={portal.kicker}>{t.elapsed}</span>
      <Elapsed startedAt={state.startedAt} offset={offset} />
    </div>
    <Dominoes key={retryKey} puzzle={state.data as DominoPuzzle} storageKey={storageKey} busy={busy} onSolved={onSolved}
      devSolution={getDevAnswer() ? state.devSolution?.placements : undefined}
      serverFailing={state.check && !state.check.ok ? state.check.failing : undefined} />
  </section>;

  if (state?.phase === "done" && results && !racing) body = <section className={styles.card} data-results>
    {results.bonus === MAX_BONUS && <Applause label={mn.trivia.bravo} />}
    <p className={portal.kicker}>{results.expired ? t.resultsTitle : results.solved ? `${t.solved} · ${t.resultsTitle}` : t.over}</p>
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
    {game === "wordguess" && guessed && <WordBoard progress={guessed} played />}
    {game === "unblock" && state.data && state.submission && <ParkingLot puzzle={state.data as UnblockPuzzle}
      pos={replay(state.data as UnblockPuzzle, state.submission as UnblockMove[])} out small />}
    {game === "dominoes" && state.data && state.submission && <DominoBoard puzzle={state.data as DominoPuzzle} spots={(state.data as DominoPuzzle).dominoes.map((_, d) => {
      const p = (state.submission as DominoPlacement[]).find((x) => x.domino === d);
      return p ? { a: p.a, b: p.b } : null;
    })} />}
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
