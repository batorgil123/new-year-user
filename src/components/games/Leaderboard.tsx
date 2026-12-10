"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { boardStreamUrl, devChangeEvent, fetchBoard, formatNumber, type Board, type BoardRow } from "@/lib/games";
import { mn } from "@/locales/mn";
import portal from "@/components/portal/new-year.module.css";
import styles from "./games.module.css";

const t = mn.board;
const PRIZE_PLACES = 50;

/** Refetches the board whenever the server says it changed (plus a slow safety poll). */
function useBoard(token: string) {
  const [board, setBoard] = useState<Board | null>(null);
  const [failed, setFailed] = useState(false);
  const [live, setLive] = useState(false);
  const pending = useRef(0);

  const load = useCallback(() => {
    fetchBoard(token).then((b) => { setBoard(b); setFailed(false); }).catch(() => setFailed(true));
  }, [token]);

  useEffect(() => {
    const first = window.setTimeout(load, 0);
    const poll = window.setInterval(load, 30_000);
    const stream = new EventSource(boardStreamUrl);
    stream.onopen = () => setLive(true);
    stream.onerror = () => setLive(false); // EventSource reconnects by itself
    // Bursts of points (many players at once) become one refetch
    stream.onmessage = () => {
      window.clearTimeout(pending.current);
      pending.current = window.setTimeout(load, 400);
    };
    window.addEventListener(devChangeEvent, load);
    return () => {
      window.clearTimeout(first); window.clearInterval(poll); window.clearTimeout(pending.current);
      stream.close(); window.removeEventListener(devChangeEvent, load);
    };
  }, [load]);

  return { board, failed, live, load };
}

const medal = (rank: number | null) => (rank === 1 ? "gold" : rank === 2 ? "silver" : rank === 3 ? "bronze" : undefined);

function Row({ row }: { row: BoardRow }) {
  return <li className={styles.row} data-prize={row.prize ? "" : undefined} data-me={row.me ? "" : undefined}
    data-medal={medal(row.rank)} data-organizer={row.organizer ? "" : undefined}>
    <span className={styles.rank}>{row.rank ?? "–"}</span>
    <span className={styles.who}>
      <strong>{row.name}{row.me && <em className={styles.youTag}>{t.you}</em>}</strong>
      {row.organizer ? <small className={styles.orgBadge}>{t.organizer}</small> : row.department && <small>{row.department}</small>}
    </span>
    <span className={styles.pts}>{formatNumber(row.points)}</span>
    <span className={styles.prize}>{row.prize ? t.prize(formatNumber(row.prize)) : ""}</span>
  </li>;
}

/** The board's content; it lives in the games section's "Онооны самбар" tab. */
export default function Leaderboard({ token }: { token: string }) {
  const { board, failed, live, load } = useBoard(token);
  const top = board?.rows.filter((r) => r.rank !== null && r.rank <= 3) ?? [];
  const total = board?.prizes.reduce((s, p) => s + (p.to - p.from + 1) * p.amount, 0) ?? 0;
  const me = board?.me;

  return <>
        <div className={styles.boardHead}>
          <h2 id="board-title">{board?.final ? t.finalTitle : t.title}</h2>
          {board && <span className={styles.liveTag} data-live={!board.final && live ? "" : undefined}>
            {board.final ? t.frozen : t.live}
          </span>}
        </div>

        {failed && !board && <div className={styles.card}>
          <p role="alert">{t.error}</p>
          <button className={portal.secondary} onClick={load}>{mn.games.retry}</button>
        </div>}
        {!board && !failed && <div className={styles.card} aria-busy="true"><div className={styles.skeleton} /></div>}

        {board && <>
          {top.length > 0 && <section className={portal.signFrame} aria-label="1–3">
            <ol className={styles.podium}>
              {[top[1], top[0], top[2]].filter(Boolean).map((r) => <li key={r.rank} data-medal={medal(r.rank)} data-me={r.me ? "" : undefined}>
                <span className={styles.podiumRank}>{r.rank}</span>
                <strong>{r.name}</strong>
                <span className={styles.podiumPts}>{t.points(formatNumber(r.points))}</span>
                {r.prize && <span className={styles.podiumPrize}>{t.prize(formatNumber(r.prize))}</span>}
              </li>)}
            </ol>
          </section>}

          <details className={styles.pool}>
            <summary>{t.pool(formatNumber(total), PRIZE_PLACES)}</summary>
            <table>
              <thead><tr><th>{t.cols.rank}</th><th>{t.tierEach}</th></tr></thead>
              <tbody>{board.prizes.map((p) => <tr key={p.from}><td>{t.tierPlace(p.from, p.to)}</td><td>{t.prize(formatNumber(p.amount))}</td></tr>)}</tbody>
            </table>
          </details>

          {board.rows.length === 0 ? <p className={styles.card}>{t.empty}</p> : <div className={styles.table}>
            <div className={styles.head} aria-hidden="true">
              <span>{t.cols.rank}</span><span>{t.cols.name}</span><span>{t.cols.points}</span><span>{t.cols.prize}</span>
            </div>
            <ol className={styles.rows}>
              {board.rows.map((row, i) => <Fragment key={`${row.rank ?? "o"}-${row.name}-${i}`}>
                <Row row={row} />
                {row.rank === PRIZE_PLACES && <li className={styles.prizeLine} role="separator"><span>{t.prizeLine}</span></li>}
              </Fragment>)}
            </ol>
          </div>}

          {me && <aside className={styles.mine} aria-label={t.you}>
            <span className={styles.rank}>{me.organizer ? "–" : me.rank ?? "–"}</span>
            <div>
              <strong>{t.you} · {me.organizer ? t.organizer : me.rank ? t.myPlace(me.rank) : t.noPlace}</strong>
              <small>{me.hidden ? t.hidden : me.organizer ? "" : me.toPrize ? t.toPrize(formatNumber(me.toPrize)) : me.rank ? t.inPrize : ""}</small>
            </div>
            <span className={styles.pts}>{t.points(formatNumber(me.points))}</span>
          </aside>}
        </>}
  </>;
}
