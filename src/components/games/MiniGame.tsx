"use client";

import { useCallback, useEffect, useState } from "react";
import PixelIcon from "@/components/city/PixelIcon";
import { Applause } from "@/components/portal/ShowSet";
import {
  formatNumber, miniMove, miniStart, miniState, miniSubmit, refreshGames,
  type ConnectionsData, type ConnectionsProgress, type DominoPlacement, type DominoPuzzle, type MiniState,
  type MemoryData, type MemoryProgress, type SpotDiffData, type SpotDiffProgress, type WordGuessData, type WordGuessProgress,
} from "@/lib/games";
import { gameNames, mn } from "@/locales/mn";
import portal from "@/components/portal/new-year.module.css";
import Connections, { GroupBar, Mistakes } from "./Connections";
import Dominoes, { DominoBoard } from "./Dominoes";
import Memory, { MemoryBoard, MemoryExample } from "./Memory";
import SpotDiff, { SpotExample, SpotResult } from "./SpotDiff";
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
function Elapsed({ startedAt, offset }: { startedAt: string; offset: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, []);
  return <span className={styles.timerNum} role="timer" aria-label={t.elapsed}>{clock(now + offset - Date.parse(startedAt))}</span>;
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
  if (game === "spotdiff") return <>
    <ol className={styles.rules}>{mn.spotdiff.rules.map((r, i) => <li key={i}><span>{i + 1}</span>{r}</li>)}</ol>
    <div className={dom.example}>
      <span className={portal.kicker}>{t.example}</span>
      <SpotExample />
      <p className={styles.line}>{mn.spotdiff.exampleLine}</p>
    </div>
  </>;
  if (game === "memory") return <>
    <ol className={styles.rules}>{mn.memory.rules.map((r, i) => <li key={i}><span>{i + 1}</span>{r}</li>)}</ol>
    <div className={dom.example}>
      <span className={portal.kicker}>{t.example}</span>
      <MemoryExample />
      <p className={styles.line}>{mn.memory.exampleLine}</p>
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
  if (game === "spotdiff") {
    const p = state.progress as SpotDiffProgress | undefined;
    return results.solved ? mn.spotdiff.breakdown(finish, bonus) : mn.spotdiff.partial(p?.found.length ?? 0, p?.total ?? 7);
  }
  if (game === "memory") {
    const moves = (state.progress as MemoryProgress | undefined)?.moves ?? 0;
    return mn.memory.breakdown(finish, bonus, moves);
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
  const onSolved = useCallback((placements: DominoPlacement[]) => {
    void run(() => miniSubmit(token, placements));
  }, [run, token]);
  const onGuess = useCallback((move: unknown) => run(() => miniMove(token, move)), [run, token]);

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

  if (state?.phase === "intro") body = <section className={styles.card}>
    <h2 className={styles.title}>{t.howTo}</h2>
    <HowTo game={game} />
    {state.ready === false && <p className={styles.line}>{t.notReady}</p>}
    <button className={portal.primary} disabled={busy || state.ready === false} onClick={() => void run(() => miniStart(token))}>{t.start}</button>
  </section>;

  // Each game reads its own progress shape
  const linked = state?.progress as ConnectionsProgress | undefined;
  const guessed = state?.progress as WordGuessProgress | undefined;
  const flipped = state?.progress as MemoryProgress | undefined;
  const spotted = state?.progress as SpotDiffProgress | undefined;

  if (state?.phase === "playing" && game === "spotdiff" && state.data && spotted && state.startedAt) body = <section className={styles.card}>
    <div className={styles.qHead}>
      <span className={portal.kicker}>{t.elapsed}</span>
      <Elapsed startedAt={state.startedAt} offset={offset} />
    </div>
    <SpotDiff token={token} data={state.data as SpotDiffData} progress={spotted} onTap={onGuess}
      devSpots={state.devSolution?.spots} />
  </section>;

  if (state?.phase === "playing" && game === "memory" && state.data && flipped) body = <section className={styles.card}>
    <div className={styles.qHead}>
      <span className={portal.kicker}>{mn.memory.moves}</span>
      <span className={styles.timerNum}>{flipped.moves}</span>
    </div>
    <Memory data={state.data as MemoryData} progress={flipped} onFlip={onGuess} devLayout={state.devSolution?.layout} />
  </section>;

  if (state?.phase === "playing" && game === "connections" && state.data && linked) body = <section className={styles.card}>
    <div className={styles.qHead}>
      <span className={portal.kicker}>{mn.connections.mistakesLeft}</span>
      <Mistakes progress={linked} />
    </div>
    <Connections data={state.data as ConnectionsData} progress={linked} busy={busy} onGuess={onGuess}
      devGroups={state.devSolution?.groups} />
  </section>;

  if (state?.phase === "playing" && game === "wordguess" && state.data && guessed) body = <section className={styles.card}>
    <WordGuess data={state.data as WordGuessData} progress={guessed} busy={busy} onGuess={onGuess}
      devWord={state.devSolution?.word} />
  </section>;

  if (state?.phase === "playing" && game === "dominoes" && state.data && state.startedAt) body = <section className={styles.card}>
    <div className={styles.qHead}>
      <span className={portal.kicker}>{t.elapsed}</span>
      <Elapsed startedAt={state.startedAt} offset={offset} />
    </div>
    <Dominoes key={retryKey} puzzle={state.data as DominoPuzzle} storageKey={storageKey} busy={busy} onSolved={onSolved}
      devSolution={state.devSolution?.placements}
      serverFailing={state.check && !state.check.ok ? state.check.failing : undefined} />
  </section>;

  if (state?.phase === "done" && results) body = <section className={styles.card} data-results>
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
    {game === "spotdiff" && spotted && state.data && <SpotResult token={token} data={state.data as SpotDiffData} progress={spotted} />}
    {game === "memory" && flipped && state.data && <MemoryBoard data={state.data as MemoryData} faces={flipped.faces}
      up={() => true} matched={flipped.matched} small />}
    {game === "dominoes" && state.data && state.submission && <DominoBoard puzzle={state.data as DominoPuzzle} spots={(state.data as DominoPuzzle).dominoes.map((_, d) => {
      const p = state.submission!.find((x) => x.domino === d);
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
