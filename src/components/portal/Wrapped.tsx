"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import PixelIcon from "@/components/city/PixelIcon";
import { noBreak, Sample, tenure, tenureMonths } from "./profile";
import { LitTitle, Moon, Props } from "./ShowSet";
import { debutSeason, seasons } from "./seasons";
import type { WrapUp } from "./SessionProvider";
import styles from "./new-year.module.css";

function Dialog({ children, title, close, variant }: { children: ReactNode; title: string; close?: () => void; variant?: "wrapped" }) {
  const ref = useRef<HTMLDialogElement>(null);
  const closeRef = useRef(close);
  useEffect(() => { closeRef.current = close; });
  useEffect(() => {
    // showModal() биш show(): modal нь browser-ийн top layer-т гарч route-ийн хөшгийг (CityShell)
    // дардаг. Энгийн dialog нь z-index-ээр хөшгөөс доор үлдэж, хөшиг нээгдэхэд ард нь харагдана.
    ref.current?.show();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && closeRef.current) { event.preventDefault(); closeRef.current(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return <dialog ref={ref} aria-modal="true" className={[styles.dialog, variant && styles[`${variant}Dialog`]].filter(Boolean).join(" ")}>
    {(title || close) && <header className={styles.dialogHead}>
      {title && <h2>{title}</h2>}
      {close && <button className={styles.iconBtn} aria-label="Хаах" onClick={close}><PixelIcon name="close" size={18} /></button>}
    </header>}
    {children}
  </dialog>;
}

// Тойм: хот нэг барилгаас (1-р жил) бүтэн skyline (5-р жил) болж өснө
function Skyline({ n }: { n: number }) {
  const parts = [
    <g key="tower">
      <rect x="40" y="58" width="30" height="14" fill="#f3f2ee" /><rect x="44" y="62" width="16" height="7" fill="#c8323c" />
      <rect x="43" y="12" width="16" height="46" fill="#2c7682" /><rect x="59" y="8" width="5" height="50" fill="#f3f2ee" />
      {[20, 32, 44].map((y) => <rect key={y} x="43" y={y} width="16" height="1.5" fill="#f1f1ec" />)}
      <rect x="42" y="10.5" width="18" height="2" fill="#f4f7fb" /><rect x="58" y="6.5" width="7" height="2" fill="#f4f7fb" />
    </g>,
    <g key="green"><rect x="27" y="24" width="13" height="48" fill="#2f8a68" /><rect x="26" y="22.5" width="15" height="2" fill="#f4f7fb" /></g>,
    <g key="hall">
      <rect x="72" y="52" width="22" height="20" fill="#ece8dc" /><path d="M76 52 a7 7 0 0 1 14 0z" fill="#7d8a9c" />
      <path d="M78.5 47 a4.6 3 0 0 1 9 0z" fill="#f4f7fb" />{[75, 80, 85, 90].map((x) => <rect key={x} x={x} y="58" width="2" height="12" fill="#5a6678" />)}
    </g>,
    <g key="tree">
      <rect x="15" y="66" width="3" height="6" fill="#4a3626" /><path d="M16.5 40 L26 66 H7z" fill="#1f4a35" />
      <path d="M16.5 40 L19.5 48 H13.5z" fill="#f4f7fb" /><rect x="15.5" y="37" width="2" height="2" fill="#ffd34d" />
    </g>,
    <g key="blocks">
      <rect x="97" y="34" width="18" height="38" fill="#d9d2c4" /><rect x="96" y="32.5" width="20" height="2" fill="#f4f7fb" />
      {[40, 47, 54, 61].map((y) => [100, 105, 110].map((x) => <rect key={`${x}-${y}`} x={x} y={y} width="3" height="3" fill="#3b4656" />))}
      <rect x="116" y="58" width="12" height="14" fill="#c9a874" /><rect x="115" y="56.5" width="14" height="2" fill="#f4f7fb" />
    </g>,
  ];
  return <svg className={styles.skyline} viewBox="0 0 132 76" shapeRendering="crispEdges" aria-hidden="true">
    {parts.slice(0, n).map((p, i) => <g key={i} className={styles.pop}>{p}</g>)}
    <rect x="0" y="72" width="132" height="4" fill="#f4f7fb" />
  </svg>;
}

function CountUp({ to, active }: { to: number; active: boolean }) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!active) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = reduced ? 1 : Math.min(1, (now - start) / 900);
      setValue(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [to, active]);
  return <>{value}</>;
}

function StatText({ text, active }: { text: string; active: boolean }) {
  const match = /(\d+)/.exec(text);
  if (!match) return <>{text}</>;
  return <>{text.slice(0, match.index)}<b className={styles.statNumber}><CountUp to={Number(match[1])} active={active} /></b>{text.slice(match.index + match[1].length)}</>;
}

export default function Wrapped({ name, table, hiredOn, highlights, sample, company, department, position, wrapUps = [], close }: {
  name: string; table: number | null; hiredOn: string; highlights: string[]; sample: boolean; company: string; department?: string; position?: string; wrapUps?: WrapUp[]; close: () => void;
}) {
  const [active, setActive] = useState(0);
  const [copied, setCopied] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const months = tenureMonths(hiredOn);
  const debut = debutSeason(hiredOn);
  // Нээлт · тусгай зочин · Season 1–5 · баярлалаа · хуваалцах карт
  const total = seasons.length + wrapUps.length + 4;
  const grow = (i: number) => Math.min(5, Math.max(1, i - 1));

  useEffect(() => {
    const root = scroller.current;
    if (!root) return;
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.index));
    }, { root, threshold: 0.6 });
    root.querySelectorAll("[data-index]").forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  async function share() {
    const text = `${name}: MCSTechNight Show, Season 5-ийн тусгай зочин. ${company}-д ${tenure(hiredOn)}, Season ${debut}-ээс хойш. ✦`;
    try {
      if (navigator.share) await navigator.share({ title: "MCSTechNight Show · Season 5", text });
      else { await navigator.clipboard.writeText(text); setCopied(true); }
    } catch { /* хэрэглэгч цуцалсан */ }
  }

  const slide = (i: number, body: ReactNode, variant?: "intro" | "call") => <section key={i} data-index={i} className={styles.slide} data-variant={variant}
    style={{ "--t": `${Math.round((i / (total - 1)) * 100)}%` } as CSSProperties}>
    {variant && <><i className={styles.drapeSide} /><i className={styles.drapeSide} data-right /></>}
    {variant === "intro" ? body : <div className={styles.slideCard}>{body}</div>}
    {variant !== "intro" && <Skyline n={grow(i)} />}
  </section>;

  return <Dialog variant="wrapped" title="" close={close}>
    <div className={styles.progress}>{Array.from({ length: total }, (_, i) => <span key={i} data-active={i <= active || undefined} />)}</div>
    <div ref={scroller} className={styles.slides}>
      {slide(0, <div className={styles.intro}>
        <Moon className={styles.introMoon} />
        <div className={styles.introSign}>
          <p className={styles.kicker}>Өмнөх ангиудад…</p>
          <strong>Previously on MCSTechNight</strong>
          <span>Season 1 → Season 5</span>
        </div>
        <p className={styles.introLine}>{noBreak(name)}, таны таван улирал эхэлж байна. Доош гүйлгээрэй ↓</p>
        {sample && <Sample>Жишээ өгөгдөл</Sample>}
      </div>, "intro")}
      {slide(1, <>
        <p className={styles.kicker}>Энэ улирлын тусгай зочин</p>
        <strong className={styles.seasonTitle}>Та ✦</strong>
        <strong className={styles.statHuge}>
          {months >= 12 && <><CountUp to={Math.floor(months / 12)} active={active === 1} /> жил </>}
          {months % 12 > 0 && <><CountUp to={months % 12} active={active === 1} /> сар</>}
          {months === 0 && "1 сараас бага"}
        </strong>
        {(department || position) && <p>{[department, position].filter(Boolean).join(" · ")}</p>}
        <p>{hiredOn}-нээс хойш {company}-ийн тайзан дээр</p>
      </>)}
      {seasons.map((s, k) => slide(k + 2, <>
        <p className={styles.kicker}>Season {s.n} · {s.year} {s.sample && <Sample />}</p>
        <strong className={styles.seasonTitle}>{s.title}</strong>
        {s.n === debut && <span className={styles.debut}>Таны анхны улирал ✦</span>}
        {s.n < debut && <span className={styles.offStage}>Та энэ улиралд хараахан ирээгүй байсан</span>}
        <ul className={styles.seasonList}>{s.highlights.map((h) => <li key={h}>{h}</li>)}</ul>
        {s.n === seasons.length && highlights.length > 0 && <>
          <p className={styles.kicker}>Таны энэ улирал {sample && <Sample />}</p>
          <ul className={styles.seasonList} data-mine>{highlights.map((text, i) => <li key={i}><StatText text={text} active={active === k + 2} /></li>)}</ul>
        </>}
      </>))}
      {wrapUps.map(({ title, value, people }, index) => slide(seasons.length + 2 + index, <>
        <p className={styles.kicker}>{title}</p>
        <strong className={styles.seasonTitle}>{value}</strong>
        {people.length > 0
          ? <ul className={styles.seasonList}>{people.map((person, i) => <li key={i}>{person}</li>)}</ul>
          : <p>Тантай ижил хүн энэ бүлэгт алга.</p>}
      </>))}
      {slide(total - 2, <>
        <strong className={styles.farewellTitle}>Баярлалаа, {noBreak(name)}!</strong>
        <p className={styles.farewellNote}>Ирэх жил дахин уулзацгаая ✦</p>
        <Props />
      </>, "call")}
      {slide(total - 1, <div className={styles.shareCard}>
        <LitTitle size="md" />
        <p className={styles.kicker}>Special guest</p>
        <strong className={styles.shareName}>{noBreak(name)}</strong>
        <dl>
          {table && <div><dt>Ширээ</dt><dd>#{table}</dd></div>}
          <div><dt>Хамт</dt><dd>{tenure(hiredOn)}</dd></div>
          <div><dt>Анхны</dt><dd>S{debut}</dd></div>
        </dl>
        <div className={styles.actions}>
          <button className={styles.primary} onClick={() => void share()}><PixelIcon name="share" size={18} />{copied ? "Хуулсан ✦" : "Хуваалцах"}</button>
          <button className={styles.secondary} onClick={close}>Дуусгах</button>
        </div>
      </div>)}
    </div>
  </Dialog>;
}
