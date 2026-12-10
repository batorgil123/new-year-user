"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import PixelIcon from "@/components/city/PixelIcon";
import {
  adminDisqualify, adminPlayer, adminPlayers, adminWinners, downloadWinnersCsv, formatNumber,
  type AdminAttempt, type AdminPlayer, type AdminPlayerDetail, type AdminWinners,
} from "@/lib/games";
import { ApiError } from "@/lib/api";
import { dateLabel, gameNames, mn } from "@/locales/mn";
import portal from "@/components/portal/new-year.module.css";
import styles from "./games.module.css";
import a from "./admin.module.css";

// Organiser admin (GAMES_SPEC §12 step 7). Every request is checked on the server;
// this screen is only shown to organisers so others never see the button.

const t = mn.admin;
type Filter = keyof typeof t.filters;
const FILTERS = Object.keys(t.filters) as Filter[];

const clock = (ms: number) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}с`;
const ubParts = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Ulaanbaatar", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});
/** "12-р сарын 10, 09:43" in Ulaanbaatar time */
const ubTime = (iso: string) => {
  const p = Object.fromEntries(ubParts.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.month}-р сарын ${p.day}, ${p.hour}:${p.minute}`;
};
const message = (e: unknown) => (e instanceof ApiError && e.status === 403 ? t.forbidden : e instanceof Error && e.message ? e.message : t.error);

const matches = (p: AdminPlayer, filter: Filter, q: string) => {
  if (filter === "prize" && p.prize === null) return false;
  if (filter === "disqualified" && !p.disqualified) return false;
  if (filter === "organizer" && !p.organizer) return false;
  if (filter === "test" && !p.test) return false;
  return !q || [p.name, p.email, p.department ?? ""].some((v) => v.toLowerCase().includes(q));
};

function Badges({ p }: { p: AdminPlayer }) {
  if (!p.disqualified && !p.organizer && !p.test) return null;
  return <span className={a.badges}>
    {p.disqualified && <em data-kind="dq">{t.badges.disqualified}</em>}
    {p.organizer && <em data-kind="org">{t.badges.organizer}</em>}
    {p.test && <em>{t.badges.test}</em>}
  </span>;
}

function Players({ players, onOpen }: { players: AdminPlayer[]; onOpen: (id: string) => void }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const q = query.trim().toLowerCase();
  const shown = useMemo(() => players.filter((p) => matches(p, filter, q)), [players, filter, q]);
  return <section className={styles.card}>
    <input className={a.search} type="search" value={query} onChange={(e) => setQuery(e.target.value)}
      placeholder={t.search} aria-label={t.search} />
    <div className={a.chips} role="group" aria-label={t.tabs.players}>
      {FILTERS.map((f) => <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)}>{t.filters[f]}</button>)}
    </div>
    <p className={a.count}>{t.count(shown.length)}</p>
    {shown.length === 0 ? <p className={styles.line}>{t.none}</p> : <ul className={a.list}>
      {shown.map((p) => <li key={p.id}>
        <button type="button" className={a.row} onClick={() => onOpen(p.id)} data-dq={p.disqualified || undefined}>
          <span className={a.rank}>{p.rank ?? "–"}</span>
          <span className={a.who}>
            <strong>{p.name}</strong>
            <small>{p.email}</small>
            <Badges p={p} />
          </span>
          <span className={a.pts}>
            <strong>{formatNumber(p.points)}</strong>
            <small>{p.prize ? `${formatNumber(p.prize)}₮` : t.played(p.played)}</small>
          </span>
        </button>
      </li>)}
    </ul>}
  </section>;
}

function Attempt({ at }: { at: AdminAttempt }) {
  const extra = [
    at.solved === null ? null : at.solved ? t.solved : t.unsolved,
    at.game !== "trivia" && at.moves !== null ? t.moves(at.moves) : null,
  ].filter(Boolean).join(" · ");
  return <li className={a.attempt}>
    <span className={a.rank} aria-label={dateLabel(at.day)}>{Number(at.day.slice(8))}</span>
    <div>
      <strong>{gameNames[at.game]}</strong>
      <small>{t.status[at.status]}{at.durationMs !== null ? ` · ${clock(at.durationMs)}` : ""}{extra ? ` · ${extra}` : ""}</small>
      {at.answers && at.answers.length > 0 && <span className={a.answers}>
        {at.answers.map((x) => <em key={x.position} data-correct={x.correct || undefined}>
          {t.answer(x.position, x.correct, x.ms === null ? t.timedOut : seconds(x.ms))}
        </em>)}
      </span>}
    </div>
    <span className={a.score}>{formatNumber(at.score)}</span>
  </li>;
}

function Moderate({ token, detail, meId, onDone }: {
  token: string; detail: AdminPlayerDetail; meId: string; onDone: (d: AdminPlayerDetail) => void;
}) {
  const p = detail.player;
  const [reason, setReason] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const remove = !p.disqualified;

  if (p.id === meId) return <p className={styles.line}>{t.cantSelf}</p>;
  if (remove && p.organizer) return <p className={styles.line}>{t.cantOrganizer}</p>;

  async function send() {
    setBusy(true);
    try {
      onDone(await adminDisqualify(token, p.id, remove, reason.trim()));
      setReason(""); setConfirming(false); setError("");
    } catch (e) {
      setError(message(e));
    } finally { setBusy(false); }
  }

  return <section className={a.moderate} data-remove={remove || undefined}>
    <h3>{remove ? t.disqualifyTitle : t.reinstateTitle}</h3>
    <p className={styles.line}>{remove ? t.disqualifyLine : t.reinstateLine}</p>
    <label className={a.field}>
      <span>{t.reason}</span>
      <textarea value={reason} maxLength={200} rows={2} placeholder={t.reasonHint}
        onChange={(e) => { setReason(e.target.value); setConfirming(false); }} />
    </label>
    {error && <p role="alert" className={a.error}>{error}</p>}
    {confirming ? <div className={a.confirm}>
      <p>{remove ? t.confirmDisqualify(p.name) : t.confirmReinstate(p.name)}</p>
      <button type="button" className={remove ? a.danger : portal.primary} disabled={busy} onClick={() => void send()}>{t.yes}</button>
      <button type="button" className={portal.secondary} disabled={busy} onClick={() => setConfirming(false)}>{t.cancel}</button>
    </div> : <button type="button" className={remove ? a.danger : portal.primary} disabled={!reason.trim()}
      onClick={() => setConfirming(true)}>{remove ? t.disqualify : t.reinstate}</button>}
  </section>;
}

function PlayerDetail({ token, id, meId, onChanged }: { token: string; id: string; meId: string; onChanged: () => void }) {
  const [detail, setDetail] = useState<AdminPlayerDetail | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    adminPlayer(token, id).then(setDetail).catch((e: unknown) => setError(message(e)));
  }, [token, id]);

  if (error) return <div className={styles.card}><p role="alert">{error}</p></div>;
  if (!detail) return <div className={styles.card} aria-busy="true"><div className={styles.skeleton} /></div>;
  const p = detail.player;
  return <>
    <section className={styles.card}>
      <div className={a.person}>
        <h2 className={styles.title}>{p.name}</h2>
        <small>{p.email}{p.department ? ` · ${p.department}` : ""}</small>
        <Badges p={p} />
      </div>
      <dl className={a.stats}>
        <div><dt>{t.stats.rank}</dt><dd>{p.rank ?? "–"}</dd></div>
        <div><dt>{t.stats.points}</dt><dd>{formatNumber(p.points)}</dd></div>
        <div><dt>{t.stats.prize}</dt><dd>{p.prize ? `${formatNumber(p.prize)}₮` : "–"}</dd></div>
        <div><dt>{t.stats.time}</dt><dd>{clock(p.durationMs)}</dd></div>
      </dl>
      <p className={a.count}>{t.logins(detail.loginDays.length)}</p>
    </section>
    <section className={styles.card}>
      <h3 className={a.h3}>{t.attempts}</h3>
      {detail.attempts.length === 0 ? <p className={styles.line}>{t.noAttempts}</p>
        : <ul className={a.list}>{detail.attempts.map((x) => <Attempt key={x.day} at={x} />)}</ul>}
    </section>
    <section className={styles.card}>
      <Moderate token={token} detail={detail} meId={meId} onDone={(d) => { setDetail(d); onChanged(); }} />
      {detail.moderation.length > 0 && <>
        <h3 className={a.h3}>{t.history}</h3>
        <ul className={a.history}>
          {[...detail.moderation].reverse().map((m, i) => <li key={i}>
            <strong>{t.historyLine(m.action, m.byName, ubTime(m.at))}</strong>
            <span>{m.reason}</span>
          </li>)}
        </ul>
      </>}
    </section>
  </>;
}

function Winners({ token }: { token: string }) {
  const [winners, setWinners] = useState<AdminWinners | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    adminWinners(token).then(setWinners).catch((e: unknown) => setError(message(e)));
  }, [token]);

  async function csv() {
    setBusy(true);
    try { await downloadWinnersCsv(token); setError(""); } catch (e) { setError(message(e)); } finally { setBusy(false); }
  }

  if (error && !winners) return <div className={styles.card}><p role="alert">{error}</p></div>;
  if (!winners) return <div className={styles.card} aria-busy="true"><div className={styles.skeleton} /></div>;
  return <section className={styles.card}>
    <p className={a.status} data-final={winners.final || undefined}>{winners.final ? t.winnersFinal : t.winnersPreview}</p>
    <p className={a.total}>{t.winnersTotal(winners.rows.length, formatNumber(winners.total))}</p>
    <button type="button" className={portal.primary} disabled={busy || !winners.rows.length} onClick={() => void csv()}>{t.csv}</button>
    <p className={a.count}>{t.csvLine}</p>
    {error && <p role="alert" className={a.error}>{error}</p>}
    <ol className={a.list}>
      {winners.rows.map((w) => <li key={w.rank} className={a.winner}>
        <span className={a.rank}>{w.rank}</span>
        <span className={a.who}><strong>{w.name}</strong><small>{w.email}</small></span>
        <span className={a.prize}>{formatNumber(w.prize)}₮</span>
      </li>)}
    </ol>
  </section>;
}

export default function OrganizerAdmin({ token, meId, onClose }: { token: string; meId: string; onClose: () => void }) {
  const [tab, setTab] = useState<"players" | "winners">("players");
  const [open, setOpen] = useState<string | null>(null);
  const [players, setPlayers] = useState<AdminPlayer[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    adminPlayers(token).then((p) => { setPlayers(p); setError(""); }).catch((e: unknown) => setError(message(e)));
  }, [token]);
  useEffect(() => {
    const first = window.setTimeout(load, 0);
    return () => window.clearTimeout(first);
  }, [load]);

  return <>
    <div className={portal.screenBackdrop} aria-hidden="true" />
    <section className={portal.screen} aria-labelledby="admin-title">
      <div className={portal.screenInner}>
        <header className={portal.screenHead}>
          <button className={portal.iconBtn} aria-label={open ? t.listBack : t.back}
            onClick={() => (open ? setOpen(null) : onClose())}><PixelIcon name="back" size={18} /></button>
          <div>
            <p className={portal.kicker}>{t.kicker}</p>
            <h1 id="admin-title">{t.title}</h1>
          </div>
        </header>

        {!open && <div className={a.tabs} role="tablist">
          {(["players", "winners"] as const).map((k) => <button key={k} type="button" role="tab"
            aria-selected={tab === k} onClick={() => setTab(k)}>{t.tabs[k]}</button>)}
        </div>}

        {open ? <PlayerDetail token={token} id={open} meId={meId} onChanged={load} />
          : tab === "winners" ? <Winners token={token} />
            : error && !players ? <div className={styles.card}><p role="alert">{error}</p></div>
              : !players ? <div className={styles.card} aria-busy="true"><div className={styles.skeleton} /></div>
                : <Players players={players} onOpen={setOpen} />}
      </div>
    </section>
  </>;
}
