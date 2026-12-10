"use client";

import { useRef, type KeyboardEvent } from "react";
import PixelIcon from "@/components/city/PixelIcon";
import { mn } from "@/locales/mn";
import portal from "@/components/portal/new-year.module.css";
import GameDayCard from "./GameDayCard";
import Leaderboard from "./Leaderboard";
import styles from "./games.module.css";

const t = mn.hub;
export type HubTab = "today" | "board";
const TABS: HubTab[] = ["today", "board"];

/** The games section (Тоглоом): today's game and the leaderboard, as two tabs. */
export default function GamesHub({ token, tab, onTab, onClose, onPlay, onOpenAdmin }: {
  token: string; tab: HubTab; onTab: (tab: HubTab) => void; onClose: () => void;
  onPlay: (game: string) => void; onOpenAdmin: () => void;
}) {
  const refs = useRef<Record<HubTab, HTMLButtonElement | null>>({ today: null, board: null });

  // Arrow keys move between tabs (WAI-ARIA tabs pattern)
  function onKey(e: KeyboardEvent) {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = TABS[(TABS.indexOf(tab) + step + TABS.length) % TABS.length];
    onTab(next);
    refs.current[next]?.focus();
  }

  return <>
    <div className={portal.screenBackdrop} aria-hidden="true" />
    <section className={portal.screen} aria-labelledby="hub-title">
      <div className={portal.screenInner}>
        <header className={portal.screenHead}>
          <button className={portal.iconBtn} aria-label={t.back} onClick={onClose}><PixelIcon name="back" size={18} /></button>
          <div><p className={portal.kicker}>{t.place}</p><h1 id="hub-title">{t.title}</h1></div>
        </header>

        <div className={styles.hubTabs} role="tablist" aria-label={t.tabsLabel} onKeyDown={onKey}>
          {TABS.map((id) => <button key={id} ref={(el) => { refs.current[id] = el; }} role="tab" id={`hub-tab-${id}`}
            aria-selected={tab === id} aria-controls={`hub-panel-${id}`} tabIndex={tab === id ? 0 : -1}
            onClick={() => onTab(id)}>
            {t[id]}
          </button>)}
        </div>

        <div role="tabpanel" id={`hub-panel-${tab}`} aria-labelledby={`hub-tab-${tab}`} className={styles.hubPanel}>
          {tab === "today"
            ? <GameDayCard token={token} onPlay={onPlay} onOpenAdmin={onOpenAdmin} />
            : <Leaderboard token={token} />}
        </div>
      </div>
    </section>
  </>;
}
