"use client";

import { useCallback, useEffect, useState } from "react";
import PixelIcon from "@/components/city/PixelIcon";
import { checkin, devChangeEvent, formatNumber, setDevNow, type GameDay } from "@/lib/games";
import { dateLabel, gameNames, mn } from "@/locales/mn";
import portal from "@/components/portal/new-year.module.css";
import styles from "./games.module.css";

const t = mn.games;

/** Ticks the server's "before start" countdown locally between refreshes. */
function useLeft(gameDay: GameDay | null, fetchedAt: number) {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (!gameDay || gameDay.state !== "before") return;
    const update = () => setLeft(Math.max(0, Date.parse(gameDay.startsAt) - Date.parse(gameDay.now) - (Date.now() - fetchedAt)));
    const first = window.setTimeout(update, 0);
    const timer = window.setInterval(update, 1000);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, [gameDay, fetchedAt]);
  return left;
}

/** Mini games are added one per build step; until then their day shows "being prepared". */
const PLAYABLE = new Set(["trivia", "dominoes", "connections", "wordguess", "unblock", "boat"]);

/**
 * Today's game, the 11-day strip and my points. Opening it is also the daily check-in
 * (login points), so the home sheet shows a compact copy: "home" drops the strip.
 */
export default function GameDayCard({ token, onPlay, onOpenAdmin, variant = "full" }: {
  token: string; onPlay: (game: string) => void; variant?: "full" | "home";
  /** Organisers only: the server refuses everyone else anyway */
  onOpenAdmin?: () => void;
}) {
  const [gameDay, setGameDay] = useState<GameDay | null>(null);
  const [fetchedAt, setFetchedAt] = useState(0);
  const [failed, setFailed] = useState(false);

  const load = useCallback(() => {
    checkin(token)
      .then((d) => { setGameDay(d); setFetchedAt(Date.now()); setFailed(false); })
      .catch(() => setFailed(true));
  }, [token]);

  useEffect(() => {
    const first = window.setTimeout(load, 0);
    // The day can change while the app is open (midnight, 24 Dec 15:00)
    const timer = window.setInterval(load, 60_000);
    window.addEventListener(devChangeEvent, load);
    window.addEventListener("focus", load);
    return () => {
      window.clearTimeout(first); window.clearInterval(timer);
      window.removeEventListener(devChangeEvent, load); window.removeEventListener("focus", load);
    };
  }, [load]);

  const left = useLeft(gameDay, fetchedAt);

  if (failed && !gameDay) return <div className={styles.card}>
    <p role="alert">{t.error}</p>
    <button className={portal.secondary} onClick={load}>{t.retry}</button>
  </div>;
  if (!gameDay) return <div className={styles.card} aria-busy="true"><div className={styles.skeleton} /></div>;

  const today = gameDay.calendar.find((d) => d.day === gameDay.day);
  const minutes = Math.floor(left / 60_000);
  const soon = [Math.floor(minutes / 1440), Math.floor(minutes / 60) % 24, minutes % 60];

  return <section className={styles.card} aria-label={t.kicker}>
    {gameDay.state === "before" && <>
      <p className={portal.kicker}>{t.kicker}</p>
      <h2 className={styles.title}>{t.soonTitle}</h2>
      <p className={styles.line}>{t.soonLine}</p>
      <div className={styles.soon} role="timer">
        {soon.map((v, i) => <div key={t.soonUnits[i]}><strong>{String(v).padStart(2, "0")}</strong><span>{t.soonUnits[i]}</span></div>)}
      </div>
    </>}

    {gameDay.state === "active" && gameDay.game && <>
      <p className={portal.kicker}>{t.todayKicker(gameDay.day)}</p>
      {today?.status === "played" ? <>
        <h2 className={styles.title}>{t.playedTitle}</h2>
        <p className={styles.line}>{t.playedLine}</p>
        {PLAYABLE.has(gameDay.game) && <button className={portal.secondary} onClick={() => onPlay(gameDay.game!)}>{t.seeResult}</button>}
      </> : <>
        <h2 className={styles.title}><span className={styles.lit}>{gameNames[gameDay.game]}</span></h2>
        {PLAYABLE.has(gameDay.game)
          ? <button className={portal.primary} onClick={() => onPlay(gameDay.game!)}>{gameDay.todayAttempt === "started" ? t.resume : t.play}</button>
          : <button className={portal.primary} disabled>{t.notReady}</button>}
      </>}
    </>}

    {gameDay.state === "closed" && <>
      <p className={portal.kicker}>{t.kicker}</p>
      <h2 className={styles.title}><span className={styles.lit}>{t.closedTitle}</span></h2>
      <p className={styles.line}>{t.closedLine}</p>
    </>}

    {gameDay.state !== "before" && <p className={styles.mePoints}>
      <strong>{t.myPoints(formatNumber(gameDay.me.points))}</strong>
      {gameDay.me.rank && !gameDay.me.organizer && <span>{t.myRank(gameDay.me.rank)}</span>}
    </p>}

    {variant === "full" && <ol className={styles.strip} aria-label={t.stripLabel}>
      {gameDay.calendar.map((d) => <li key={d.day} data-status={d.status}
        aria-label={`${dateLabel(d.day)}, ${gameNames[d.game]}, ${t.status[d.status]}`}
        aria-current={d.status === "today" ? "date" : undefined}>
        <strong aria-hidden="true">{Number(d.day.slice(8))}</strong>
        <i aria-hidden="true">{d.status === "locked" ? <PixelIcon name="lock" size={11} /> : d.status === "played" ? "✓" : d.status === "today" ? "●" : "–"}</i>
      </li>)}
    </ol>}
    {/* ТҮР (тест): өдрөөс үл хамааран бүх өдрийн тоглоомыг шууд тоглох — 14-нөөс өмнө устгана */}
    {variant === "full" && <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
      {gameDay.calendar.map((d) => <button key={d.day} className={portal.secondary}
        onClick={() => { setDevNow(`${d.day}T12:00:00+08:00`); onPlay(d.game); }}>
        {Number(d.day.slice(8))} · {gameNames[d.game]}
      </button>)}
    </div>}
    {variant === "full" && gameDay.me.organizer && onOpenAdmin && <button className={portal.secondary} onClick={onOpenAdmin}>{mn.admin.open}</button>}
  </section>;
}
