"use client";

import { useCallback, useEffect, useState } from "react";
import { checkin, devChangeEvent, formatNumber, type GameDay } from "@/lib/games";
import { gameNames, mn } from "@/locales/mn";
import portal from "@/components/portal/new-year.module.css";
import RoadMap from "./RoadMap";
import styles from "./games.module.css";

const t = mn.games;

/** What the card counts down to: the first game day, or 12:00 when today's game opens. */
function countdownTarget(gameDay: GameDay | null) {
  if (!gameDay) return null;
  if (gameDay.state === "before") return gameDay.startsAt;
  const opens = gameDay.hours && !gameDay.hours.open && gameDay.now < gameDay.hours.opensAt;
  return opens ? gameDay.hours!.opensAt : null;
}

/**
 * Ticks the server's countdown locally between refreshes (server time, so a wrong phone
 * clock doesn't matter) and asks for a refresh when it reaches zero.
 */
function useLeft(gameDay: GameDay | null, fetchedAt: number, onZero: () => void) {
  const [left, setLeft] = useState(0);
  const target = countdownTarget(gameDay);
  useEffect(() => {
    if (!gameDay || !target) return;
    let fired = false;
    const update = () => {
      const ms = Math.max(0, Date.parse(target) - Date.parse(gameDay.now) - (Date.now() - fetchedAt));
      setLeft(ms);
      if (ms === 0 && !fired) { fired = true; onZero(); }
    };
    const first = window.setTimeout(update, 0);
    const timer = window.setInterval(update, 1000);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, [gameDay, target, fetchedAt, onZero]);
  return left;
}

/** Mini games are added one per build step; until then their day shows "being prepared". */
const PLAYABLE = new Set(["trivia", "snowrun", "connections", "whack", "unblock", "boat"]);

/**
 * Today's game, the 11-day road and my points. Opening it is also the daily check-in
 * (login points), so the home sheet shows a compact copy: "home" drops the road.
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

  const left = useLeft(gameDay, fetchedAt, load);

  if (failed && !gameDay) return <div className={styles.card}>
    <p role="alert">{t.error}</p>
    <button className={portal.secondary} onClick={load}>{t.retry}</button>
  </div>;
  if (!gameDay) return <div className={styles.card} aria-busy="true"><div className={styles.skeleton} /></div>;

  const today = gameDay.calendar.find((d) => d.day === gameDay.day);
  const minutes = Math.floor(left / 60_000);
  const soon = [Math.floor(minutes / 1440), Math.floor(minutes / 60) % 24, minutes % 60];
  const seconds = Math.ceil(left / 1000);
  const wait = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
  // Before 12:00: today's game is shown but can't be started yet (a game in progress can)
  const waiting = gameDay.state === "active" && !!countdownTarget(gameDay) && gameDay.todayAttempt !== "started";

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
      </> : waiting ? <>
        <h2 className={styles.title}><span className={styles.lit}>{gameNames[gameDay.game]}</span></h2>
        <p className={styles.opens}>{t.opensAt(new Date(gameDay.hours!.opensAt).toLocaleTimeString("en-GB", { timeZone: "Asia/Ulaanbaatar", hour: "2-digit", minute: "2-digit" }))}</p>
        <div className={styles.soon} role="timer" aria-label={t.opensIn}>
          {wait.map((v, i) => <div key={t.waitUnits[i]}><strong>{String(v).padStart(2, "0")}</strong><span>{t.waitUnits[i]}</span></div>)}
        </div>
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

    {variant === "full" && gameDay.state !== "before" && <RoadMap gameDay={gameDay} waiting={waiting}
      onPlay={onPlay} playable={(g) => PLAYABLE.has(g)} />}
    {variant === "full" && gameDay.me.organizer && onOpenAdmin && <button className={portal.secondary} onClick={onOpenAdmin}>{mn.admin.open}</button>}
  </section>;
}
