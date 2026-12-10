"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import { ApiError, apiGet, apiPost } from "@/lib/api";
import type { PortalSession } from "@/lib/portal-data";
import type { BuildingId } from "@/components/city/cityEngine";
import PixelIcon, { type IconName } from "@/components/city/PixelIcon";
import Snow from "./Snow";
import DecoTree from "@/features/deco-tree/components/DecoTree";
import { playFireworks } from "@/components/city/sound";
import { Applause, Curtain, LitTitle, Moon, OnAir, Props, Splash, StageFrame, Sweep } from "./ShowSet";
import { debutSeason, seasons } from "./seasons";
import styles from "./winter.module.css";

const CityScene = dynamic(() => import("@/components/city/CityScene"), {
  ssr: false,
  loading: () => <div className={styles.cityLoading} />,
});

type Question = { day: string; prompt: string; options: string[] };
type Profile = {
  name: string; company: string; team: string | null; teammates: string[];
  hiredOn: string | null; highlights: string[]; question: Question | null;
};
const sessionKey = "galaxyUserSession";
const triviaKey = "nyTriviaDays";
const splashKey = "mcstnSplashSeen";

// Хот бол цэс: барилга бүр шоуны нэг сегмент
const features: { id: BuildingId; tab: string; icon: IconName; place: string; title: string; line: string; action: string }[] = [
  { id: "tower", tab: "Шинэ он", icon: "tower", place: "Central Park Tower", title: "Showtime", line: "Шинэ он хүртэлх тоолол эхэллээ. LED дэлгэц секунд бүрийг тоолж байна.", action: "Тоололд орох" },
  { id: "tree", tab: "Гацуур", icon: "tree", place: "Талбайн гацуур", title: "Centre Stage", line: "Өнөө оройн гол од бол гацуур. Хамт олны захидлыг уншаад өөрийнхөө үгийг өлгөөрэй.", action: "Тайзан дээр гарах" },
  { id: "cafe", tab: "Асуулт", icon: "cup", place: "Булангийн кафе", title: "Tonight's Question", line: "Өнөө оройн асуулт бэлэн. Хариулаад алга ташилтаа аваарай!", action: "Асуултыг нээх" },
  { id: "hall", tab: "Тойм", icon: "hall", place: "Хотын ордон", title: "Previously on MCSTechNight", line: "Season 1-ээс 5 хүртэл: өмнөх ангиудад юу болсныг эргэн харъя.", action: "Ангиудыг үзэх" },
  { id: "neighbour", tab: "Хөтөч", icon: "clock", place: "Ногоон цамхаг", title: "Run of Show", line: "Өнөө оройн хөтөлбөр, тоглоомын цаг.", action: "Хөтөлбөр нээх" },
  { id: "blocks", tab: "Баг", icon: "team", place: "Панел байрууд", title: "The Crew", line: "Таны баг, ширээ, тоглоомын цаг.", action: "Багаа харах" },
];
const featureById = Object.fromEntries(features.map((f) => [f.id, f])) as Record<BuildingId, (typeof features)[number]>;
const labels = Object.fromEntries(features.map((f) => [f.id, f.title])) as Record<BuildingId, string>;

const mockTeams = [
  { name: "TEAM 1 ", members: ["Ану", "Тэмүүлэн", "Мөнхөө"] },
  { name: "Polaris", members: ["Номин", "Энхээ", "Саруул"] },
  { name: "3-р баг", members: ["Хулан", "Билгүүн", "Төгөлдөр"] },
];
const mockProgram = [
  { time: "18:00", title: "Зочдыг угтах" },
  { time: "18:30", title: "TechPack-ийн 5 жилийн ойн нээлт" },
  { time: "19:00", title: "Таван жилийн онцлох мөчүүд" },
  { time: "19:30", title: "Багийн тоглоом" },
  { time: "20:30", title: "Шагнал гардуулах" },
  { time: "21:00", title: "Шинэ жилийн баярын хөтөлбөр" },
];
const mockHiredOn = "2022-03-14";
const mockHighlights = [
  "Энэ жил 12 төсөл амжилттай хүлээлгэн өглөө 🚀",
  "Хамт олондоо 48 удаа тусалж, дэмжлэг үзүүлсэн",
  "Шинэ системийг 3 сарын дотор нэвтрүүлэхэд гол үүрэг гүйцэтгэсэн",
  "Хамгийн их \"Баярлалаа\" сонссон 5 хүний нэг ✦",
];
const mockGames = [
  { icon: "snow" as IconName, title: "Цасан бөмбөг", text: "Багаараа өрсөлдөх хурдны тоглоом · 19:30" },
  { icon: "cup" as IconName, title: "Шинэ жилийн квиз", text: "TechPack-ийн 5 жилийн түүх, 20 асуулт" },
  { icon: "gift" as IconName, title: "Нууц Санта", text: "Бэлгээ солилцох · 20:00" },
];
const mockQuestion: Question = {
  day: "mock",
  prompt: "2026 онд TechPack-д тохиолдсон хамгийн дурсамжтай мөч аль нь вэ?",
  options: ["Багийн аялал", "Том төсөл хүлээлгэн өгсөн өдөр", "Шинэ хамт олонтой танилцсан нь", "Оффисын баярууд"],
};

// Зөвхөн `pnpm dev` дээр `?preview` — backend-гүйгээр дизайныг харах жишээ профайл
const previewProfile: Profile = {
  name: "Болд", company: "TechPack", team: null, teammates: [], hiredOn: null, highlights: [], question: null,
};
const previewSession: PortalSession = {
  token: "preview", expiresAt: Number.MAX_SAFE_INTEGER, user: { id: "preview", name: "Болд", email: "preview@example.com", teamId: 0 },
};

const dateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ulaanbaatar", year: "numeric", month: "2-digit", day: "2-digit",
});
const timeFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Ulaanbaatar", hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23",
});

function tenureMonths(hiredOn: string) {
  const parts = Object.fromEntries(dateFormat.formatToParts().map(({ type, value }) => [type, Number(value)]));
  const [year, month, day] = hiredOn.split("-").map(Number);
  return Math.max(0, (parts.year - year) * 12 + parts.month - month - Number(parts.day < day));
}

function tenure(hiredOn: string) {
  const months = tenureMonths(hiredOn);
  if (months === 0) return "1 сараас бага";
  return [months >= 12 ? `${Math.floor(months / 12)} жил` : "", months % 12 ? `${months % 12} сар` : ""].filter(Boolean).join(" ");
}

// Зураасаар (Бат-Оргил, TechPack-д) мөр тасрахгүй байлгах
const noBreak = (text: string) => text.replace(/-/g, "‑");

function todayLabel() {
  const parts = Object.fromEntries(dateFormat.formatToParts(new Date()).map(({ type, value }) => [type, Number(value)]));
  return `${parts.month} сарын ${parts.day}`;
}

const dayKey = (offsetDays = 0) => dateFormat.format(new Date(Date.now() - offsetDays * 86400000));

function ubSecondsOfDay() {
  const [h, m, s] = timeFormat.format(new Date()).split(":").map(Number);
  return h * 3600 + m * 60 + s;
}

function readDays(): string[] {
  try { return JSON.parse(localStorage.getItem(triviaKey) ?? "[]") as string[]; } catch { return []; }
}

const newYear = Date.parse("2027-01-01T00:00:00+08:00");

function useCountdown(onZero: () => void) {
  const [seconds, setSeconds] = useState<number | null>(null);
  const zero = useRef(onZero);
  useEffect(() => { zero.current = onZero; });
  useEffect(() => {
    let last: number | null = null;
    const update = () => {
      const left = Math.max(0, Math.ceil((newYear - Date.now()) / 1000));
      if (last !== null && last > 0 && left === 0) zero.current();
      last = left;
      setSeconds(left);
    };
    const first = window.setTimeout(update, 0);
    const timer = window.setInterval(update, 1000);
    return () => { window.clearTimeout(first); window.clearInterval(timer); };
  }, []);
  return seconds;
}

const pad = (v: number) => String(v).padStart(2, "0");
function splitTime(seconds: number) {
  return [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60] as const;
}

// NumberFlow маягийн гүйдэг цифр
function RollingNumber({ value }: { value: number }) {
  const digits = String(value).padStart(2, "0").split("");
  return <span className={styles.roll} aria-hidden="true">
    {digits.map((digit, i) => <span key={digits.length - i} className={styles.rollDigit}>
      <span className={styles.rollTrack} style={{ transform: `translateY(${-Number(digit) * 10}%)` }}>
        {Array.from({ length: 10 }, (_, n) => <span key={n}>{n}</span>)}
      </span>
    </span>)}
  </span>;
}

function BigCountdown({ seconds }: { seconds: number | null }) {
  const units = splitTime(seconds ?? 0);
  const names = ["Өдөр", "Цаг", "Мин", "Сек"];
  if (seconds === 0) return <p className={styles.happy}>ШИНЭ ОНЫ МЭНД!</p>;
  return <div className={styles.countBig}>
    {units.map((value, i) => <div key={names[i]}>
      <strong aria-label={seconds === null ? "–" : String(value)}>{seconds === null ? "––" : <RollingNumber value={value} />}</strong>
      <span>{names[i]}</span>
    </div>)}
  </div>;
}

function chipText(seconds: number | null) {
  if (seconds === null) return <span>––:––</span>;
  if (seconds === 0) return <span>2027!</span>;
  const [d, h, m, s] = splitTime(seconds);
  // Нарийн дэлгэцэнд секундыг нууна — 360px-д багтана
  return <span>{d}д {pad(h)}:{pad(m)}<span className={styles.chipSec}>:{pad(s)}</span></span>;
}

function Dialog({ children, title, close, variant }: { children: ReactNode; title: string; close?: () => void; variant?: "quiz" | "wrapped" }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} className={[styles.dialog, variant && styles[`${variant}Dialog`]].filter(Boolean).join(" ")} onCancel={(event) => { event.preventDefault(); close?.(); }}>
    {(title || close) && <header className={styles.dialogHead}>
      {title && <h2>{title}</h2>}
      {close && <button className={styles.iconBtn} aria-label="Хаах" onClick={close}><PixelIcon name="close" size={18} /></button>}
    </header>}
    {children}
  </dialog>;
}

function Sample({ children = "Жишээ" }: { children?: ReactNode }) {
  return <span className={styles.sample}>{children}</span>;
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

function Wrapped({ name, team, hiredOn, highlights, sample, close }: {
  name: string; team: string; hiredOn: string; highlights: string[]; sample: boolean; close: () => void;
}) {
  const [active, setActive] = useState(0);
  const [copied, setCopied] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const months = tenureMonths(hiredOn);
  const debut = debutSeason(hiredOn);
  // Нээлт · тусгай зочин · Season 1–5 · curtain call · хуваалцах карт
  const total = seasons.length + 4;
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
    const text = `${name}: MCSTechNight Show, Season 5-ийн тусгай зочин. TechPack-д ${tenure(hiredOn)}, Season ${debut}-ээс хойш. ✦`;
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
        <p>{hiredOn}-нээс хойш TechPack-ийн тайзан дээр</p>
      </>)}
      {seasons.map((s, k) => slide(k + 2, <>
        <p className={styles.kicker}>Season {s.n} · {s.year} {s.sample && <Sample />}</p>
        <strong className={styles.seasonTitle}>{s.title}</strong>
        {s.n === debut && <span className={styles.debut}>Таны анхны улирал ✦</span>}
        {s.n < debut && <span className={styles.offStage}>Та энэ улиралд хараахан ирээгүй байсан</span>}
        <ul className={styles.seasonList}>{s.highlights.map((h) => <li key={h}>{h}</li>)}</ul>
        {s.n === seasons.length && <>
          <p className={styles.kicker}>Таны энэ улирал {sample && <Sample />}</p>
          <ul className={styles.seasonList} data-mine>{highlights.map((text, i) => <li key={i}><StatText text={text} active={active === k + 2} /></li>)}</ul>
        </>}
      </>))}
      {slide(total - 2, <>
        <p className={styles.kicker}>Curtain call</p>
        <strong className={styles.seasonTitle}>Баярлалаа, {noBreak(name)}!</strong>
        <p>Энэ улирлын тусгай зочин бол та. Season 6-д дахин уулзъя ✦</p>
        <Props />
      </>, "call")}
      {slide(total - 1, <div className={styles.shareCard}>
        <LitTitle size="md" />
        <p className={styles.kicker}>Special guest</p>
        <strong className={styles.shareName}>{noBreak(name)}</strong>
        <dl>
          <div><dt>Баг</dt><dd>{team}</dd></div>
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

function TriviaCard({ question, sample, picked, working, error, doneToday, onAnswer, onClose }: {
  question: Question; sample: boolean; picked: number | null; working: boolean; error: string; doneToday: boolean;
  onAnswer: (choice: number) => void; onClose?: () => void;
}) {
  const [flipped, setFlipped] = useState(false);
  const done = picked !== null || doneToday;
  const back = flipped || done;
  return <div className={styles.flip} data-flipped={back || undefined}>
    <div className={styles.flipInner}>
      <button className={styles.flipFront} onClick={() => setFlipped(true)} aria-hidden={back} tabIndex={back ? -1 : 0}>
        <PixelIcon name="cup" size={56} />
        <span className={styles.kicker}>Сегмент · {todayLabel()}</span>
        <strong>Tonight&apos;s Question</strong>
        <span className={styles.flipNote}>Өнөө оройн асуулт таныг хүлээж байна. Дарж эргүүлээрэй.</span>
      </button>
      <div className={styles.flipBack} aria-hidden={!back}>
        <p className={styles.kicker}>{todayLabel()} {sample && <Sample>Жишээ асуулт</Sample>}</p>
        {!done ? <>
          <h3 className={styles.quizPrompt}>{noBreak(question.prompt)}</h3>
          <div className={styles.choices}>{question.options.map((option, i) =>
            <button key={option} disabled={working || !back} onClick={() => onAnswer(i)}>
              <span aria-hidden="true">{String.fromCharCode(65 + i)}</span>{option}
            </button>)}
          </div>
          {error && <p role="alert" className={styles.error}>{error}</p>}
        </> : <div className={styles.quizDone}>
          <div className={styles.confetti} aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} />)}</div>
          {picked !== null ? <Applause /> : <PixelIcon name="snow" size={44} />}
          <strong>Баярлалаа! ✦</strong>
          <p>{picked !== null ? <b>{question.options[picked]}</b> : "Та өнөөдрийн асуултад хариулсан."}</p>
          {onClose && <button className={styles.primary} disabled={working} onClick={onClose}>{working ? "Хадгалж байна…" : "Хаах"}</button>}
        </div>}
      </div>
    </div>
  </div>;
}

function Streak({ days }: { days: string[] }) {
  const set = new Set(days);
  const week = Array.from({ length: 7 }, (_, i) => dayKey(6 - i));
  let streak = 0;
  for (let i = set.has(dayKey(0)) ? 0 : 1; set.has(dayKey(i)); i++) streak++;
  return <section className={styles.card}>
    <div className={styles.cardHead}><h3>Цасан ширхгийн цуваа</h3><strong className={styles.displayNum}>{streak}</strong></div>
    {streak >= 2 && <Applause label={`APPLAUSE ×${streak}`} />}
    <ol className={styles.streak}>{week.map((key) => <li key={key} data-lit={set.has(key) || undefined}>
      <PixelIcon name="snow" size={24} /><span>{Number(key.slice(8))}</span>
    </li>)}</ol>
  </section>;
}

function Tomorrow() {
  const left = 86400 - ubSecondsOfDay();
  return <section className={styles.tomorrow}>
    <span className={styles.giftBox}><PixelIcon name="gift" size={34} /><i><PixelIcon name="lock" size={14} /></i></span>
    <div><strong>Маргаашийн асуулт</strong><p>{pad(Math.floor(left / 3600))}:{pad(Math.floor(left / 60) % 60)}-ийн дараа нээгдэнэ</p></div>
  </section>;
}

export default function WinterGalaxy() {
  const [session, setSession] = useState<PortalSession | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ready, setReady] = useState(false);
  const [preview, setPreview] = useState(false);
  const [selected, setSelected] = useState<BuildingId | null>(null);
  const [screen, setScreen] = useState<BuildingId | null>(null);
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);
  const [wrapped, setWrapped] = useState(false);
  // Өнөөдрийн асуултад хариулаагүй бол (profile.question != null) орох бүрд нээгдэнэ
  const [askOpen, setAskOpen] = useState(true);
  const [picked, setPicked] = useState<number | null>(null);
  // Шоу шөнө болдог тул анхнаасаа шөнийн горим
  const [night, setNight] = useState(true);
  const [sound, setSound] = useState(false);
  const [midnightKey, setMidnightKey] = useState(0);
  const [triviaDays, setTriviaDays] = useState<string[]>([]);
  const [splash, setSplash] = useState(true);
  const [curtainKey, setCurtainKey] = useState(0);
  // Хуваалцсан линк (`/?tree=<ownerId>`): нэвтэрсний дараа тэр хүний модыг нээнэ
  const pendingTree = useRef<string | null>(null);
  const [sharedTree, setSharedTree] = useState<string | null>(null);
  const swapTimer = useRef(0);
  const soundRef = useRef(sound);
  useEffect(() => { soundRef.current = sound; }, [sound]);

  // Хөшиг хаагдсан агшинд (≈250ms) дэлгэцийг солино
  const withCurtain = useCallback((swap: () => void) => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setCurtainKey((k) => k + 1);
    window.clearTimeout(swapTimer.current);
    swapTimer.current = window.setTimeout(swap, reduced ? 180 : 250);
  }, []);

  function endSplash() {
    try { sessionStorage.setItem(splashKey, "1"); } catch { /* хадгалах боломжгүй */ }
    setSplash(false);
  }

  const startMidnight = useCallback(() => {
    setNight(true); setSelected("tower"); setScreen(null); setWrapped(false);
    setMidnightKey((k) => k + 1);
    if (soundRef.current) playFireworks();
  }, []);
  const seconds = useCountdown(startMidnight);

  const openPendingTree = useCallback(() => {
    if (!pendingTree.current) return;
    setSharedTree(pendingTree.current);
    setSelected("tree"); setScreen("tree");
    pendingTree.current = null;
  }, []);

  useEffect(() => {
    let active = true;
    async function restore() {
      const params = new URLSearchParams(window.location.search);
      const shared = params.get("tree");
      if (shared) {
        pendingTree.current = shared;
        params.delete("tree");
        window.history.replaceState(null, "", `${window.location.pathname}${params.size ? `?${params}` : ""}`);
      }
      try {
        if (process.env.NODE_ENV !== "production" && new URLSearchParams(window.location.search).has("preview")) {
          await Promise.resolve();
          if (active) { setPreview(true); setSession(previewSession); setProfile(previewProfile); }
          return;
        }
        const stored = JSON.parse(localStorage.getItem(sessionKey) ?? "null") as PortalSession | null;
        if (!stored?.token || stored.expiresAt <= Date.now()) return;
        const data = await apiGet<Profile>("/winter/me", stored.token);
        if (active) { setSession(stored); setProfile(data); openPendingTree(); }
      } catch (reason) {
        if (!active) return;
        if (reason instanceof ApiError && reason.status === 401) localStorage.removeItem(sessionKey);
        else setError("Порталтай холбогдож чадсангүй. Дахин оролдоно уу.");
      } finally {
        if (active) {
          setTriviaDays(readDays()); setReady(true);
          try { if (sessionStorage.getItem(splashKey)) setSplash(false); } catch { /* sessionStorage хаалттай */ }
        }
      }
    }
    void restore();
    return () => { active = false; };
  }, [openPendingTree]);

  async function login(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (working) return;
    setWorking(true);
    setError("");
    try {
      const result = await apiPost<PortalSession>("/auth/user/login", { email: email.trim() });
      const data = await apiGet<Profile>("/winter/me", result.token);
      localStorage.setItem(sessionKey, JSON.stringify(result));
      setSession(result);
      setProfile(data);
      openPendingTree();
    } catch (reason) {
      setError(reason instanceof ApiError && reason.status === 401
        ? "Бүртгэлтэй ажлын имэйлээ шалгана уу." : "Порталтай холбогдож чадсангүй.");
    } finally { setWorking(false); }
  }

  function logout() {
    localStorage.removeItem(sessionKey);
    setSession(null); setProfile(null); setSelected(null); setScreen(null); setWrapped(false); setPreview(false);
    setError(""); setAskOpen(true); setPicked(null);
  }

  function recordDay() {
    const next = Array.from(new Set([...triviaDays, dayKey(0)])).slice(-60);
    setTriviaDays(next);
    try { localStorage.setItem(triviaKey, JSON.stringify(next)); } catch { /* хадгалах боломжгүй */ }
  }

  async function answer(choice: number) {
    if (!profile || !session || working || picked !== null) return;
    setPicked(choice); setError("");
    if (preview) { recordDay(); return; }
    if (!profile.question) return;
    setWorking(true);
    try {
      await apiPost("/winter/answer", { day: profile.question.day, choice }, session.token);
      recordDay();
    } catch {
      setPicked(null);
      setError("Хариултыг хадгалж чадсангүй. Дахин оролдоно уу.");
    } finally { setWorking(false); }
  }

  function closeQuestion() {
    if (picked !== null && profile?.question) setProfile({ ...profile, question: null });
    setAskOpen(false); setPicked(null); setError("");
  }

  const selectBuilding = useCallback((id: BuildingId | null) => { setSelected(id); setScreen(null); }, []);

  function openFeature(id: BuildingId) {
    setSelected(id);
    setSharedTree(null);
    withCurtain(() => {
      if (id === "hall") { setScreen(null); setWrapped(true); } else setScreen(id);
    });
  }

  function tabClick(id: BuildingId) {
    if (screen) { if (id !== screen) openFeature(id); }
    else { setSelected(id); setScreen(null); }
  }

  const mockTeamIndex = Array.from(profile?.name ?? "").reduce((sum, char) => sum + (char.codePointAt(0) ?? 0), 0) % mockTeams.length;
  const sampleTeam = mockTeams[mockTeamIndex];
  const hiredOn = profile?.hiredOn || mockHiredOn;
  const highlights = profile?.highlights.length ? profile.highlights : mockHighlights;
  const sampleWrapped = !profile?.hiredOn || !profile?.highlights.length;
  const teamName = profile?.team || sampleTeam.name;
  const members = profile ? (profile.team ? profile.teammates : [profile.name, ...sampleTeam.members]) : [];
  const question = profile?.question ?? mockQuestion;
  const doneToday = triviaDays.includes(dayKey(0));
  const dusk = seconds === null ? 0 : Math.min(1, Math.max(0, 1 - seconds / (6 * 3600)));
  const feature = selected ? featureById[selected] : null;
  const onAir = seconds !== null && seconds > 0 && seconds < 86400;

  const screenBody = (id: BuildingId) => {
    if (!profile) return null;
    switch (id) {
      case "tower": return <>
        <section className={styles.signFrame} style={{ "--dusk": dusk } as CSSProperties}>
          <div className={styles.countHero}>
            <div className={styles.signHead}><p className={styles.kicker}>Шинэ он хүртэл</p><OnAir live={onAir} /></div>
            <BigCountdown seconds={seconds} />
            <h2>Шинэ жилийн мэнд, <span className={styles.name}>{noBreak(profile.name)}</span>!</h2>
            <p>{profile.company} · 00:00-д хот бүхэлдээ гэрэлтэнэ ✦</p>
          </div>
        </section>
        <section className={styles.card}>
          <div className={styles.cardHead}><h3>Ажилласан хугацаа</h3>{!profile.hiredOn && <Sample />}</div>
          <strong className={styles.metric}>{tenure(hiredOn)}</strong>
        </section>
        <button className={styles.secondary} onClick={startMidnight}>✦ Шөнө дундын шоуг урьдчилан үзэх</button>
      </>;
      case "cafe": return <>
        <TriviaCard question={question} sample={!profile.question} picked={askOpen ? null : picked} working={working} error={askOpen ? "" : error}
          doneToday={doneToday} onAnswer={(i) => void answer(i)} />
        <Streak days={triviaDays} />
        <Tomorrow />
      </>;
      case "neighbour": return <>
        <section className={styles.card}>
          <div className={styles.cardHead}><h3>Хөтөлбөр</h3><Sample /></div>
          <ol className={styles.agenda}>{mockProgram.map(({ time, title }) => <li key={time}><time>{time}</time><span>{title}</span></li>)}</ol>
        </section>
        <section className={styles.card}>
          <div className={styles.cardHead}><h3>Тоглоом</h3><Sample /></div>
          <ul className={styles.games}>{mockGames.map((g) => <li key={g.title}><span aria-hidden="true"><PixelIcon name={g.icon} size={22} /></span><div><strong>{g.title}</strong><small>{g.text}</small></div></li>)}</ul>
        </section>
      </>;
      case "tree": return session && <DecoTree session={session} initialOwnerId={sharedTree} />;
      case "blocks": return <>
        <section className={styles.teamHero}>
          <p className={styles.kicker}>ТАНЫ БАГ · 2027 {!profile.team && <Sample>Жишээ баг</Sample>}</p>
          <h2 className={styles.teamName}>{teamName}</h2>
          <div className={styles.teamStats}>
            <div><strong>{members.length}</strong><span>Гишүүн</span></div>
            <div><strong>19:30</strong><span>Тоглоом</span></div>
            <div><strong>#{(mockTeamIndex + 1) * 3}</strong><span>Ширээ</span></div>
          </div>
        </section>
        <section className={styles.card}>
          <h3>Багийн гишүүд</h3>
          <ul className={styles.memberGrid}>{members.map((name, i) => <li key={i} data-me={name === profile.name || undefined}>
            <span aria-hidden="true">{Array.from(name)[0]}</span><strong>{name}</strong>{name === profile.name && <small>Та</small>}
          </li>)}</ul>
        </section>
      </>;
      default: return null;
    }
  };

  return <main className={styles.app} data-night={night || undefined}>
    <div className={styles.sky} aria-hidden="true" />
    <CityScene className={styles.city} selected={profile ? selected : null} night={night} midnightKey={midnightKey}
      interactive={!!profile && !screen} newYear={newYear} labels={labels} onSelect={selectBuilding} />
    {(screen || !profile) && <Snow />}
    <StageFrame />
    {profile && !screen && <div className={styles.titleRow}><LitTitle size="sm" /></div>}

    <header className={styles.top}>
      <div className={styles.chip} role="timer" aria-label="Шинэ он хүртэл">
        <PixelIcon name="snow" size={18} />{chipText(seconds)}
      </div>
      <div className={styles.topRight}>
        {profile && <>
          <button className={styles.iconBtn} aria-pressed={night} aria-label={night ? "Өдрийн горим" : "Шөнийн горим"} onClick={() => setNight((n) => !n)}>
            <PixelIcon name={night ? "sun" : "moon"} size={20} />
          </button>
          <button className={styles.iconBtn} aria-pressed={sound} aria-label={sound ? "Дууг хаах" : "Дууг нээх"} onClick={() => setSound((s) => !s)}>
            <PixelIcon name={sound ? "soundOn" : "soundOff"} size={20} />
          </button>
          <button className={styles.iconBtn} aria-label="Гарах" onClick={logout}><PixelIcon name="exit" size={20} /></button>
        </>}
      </div>
    </header>

    {!ready ? <p role="status" className={styles.status}>Уншиж байна…</p> : !profile ? (
      <section className={styles.login}>
        <div className={styles.loginHead}>
          <p className={styles.kicker}>Backstage pass</p>
          <Image className={styles.logo} src="/techpack-logo-white.png" alt="TechPack" width={120} height={46} priority />
        </div>
        <h1 className={styles.loginTitle}><LitTitle size="md" /></h1>
        <p>Өнөө оройн шоу удахгүй эхэлнэ. Тайзны ард орж суудлаа эзлээрэй.</p>
        <BigCountdown seconds={seconds} />
        <form onSubmit={login} className={styles.form}>
          <label htmlFor="winter-email">Ажлын имэйл</label>
          <input id="winter-email" type="email" autoComplete="email" placeholder="name@example.com" required value={email} onChange={(e) => setEmail(e.target.value)} />
          {error && <p role="alert" className={styles.error}>{error}</p>}
          <button className={styles.primary} disabled={working}>{working ? "Нэвтэрч байна…" : "Тайзны ард орох"}</button>
        </form>
        <p className={styles.footnote}>MCSTechNight Show · Season 5 · by TechPack</p>
      </section>
    ) : <>
      {!screen && (feature ? <section className={styles.sheet} key={feature.id} aria-live="polite">
        <div className={styles.sheetHead}>
          <span className={styles.sheetIcon}><PixelIcon name={feature.icon} size={26} /></span>
          <div><p className={styles.kicker}>{feature.place}</p><h2>{feature.title}</h2></div>
          <button className={styles.iconBtn} aria-label="Хаах" onClick={() => setSelected(null)}><PixelIcon name="close" size={16} /></button>
        </div>
        <p>{feature.line}</p>
        {feature.id === "tower" && <><OnAir live={onAir} /><BigCountdown seconds={seconds} /></>}
        {feature.id === "hall" && <p className={styles.sheetStat}>Ажилласан хугацаа: <b>{tenure(hiredOn)}</b></p>}
        {feature.id === "blocks" && <p className={styles.sheetStat}>Таны баг: <b>{teamName}</b></p>}
        <button className={styles.primary} onClick={() => openFeature(feature.id)}>{feature.action}</button>
      </section> : <section className={styles.sheet} key="home">
        <p className={styles.kicker}>Tonight · Season 5</p>
        <h1 className={styles.greeting}>Тавтай морил, <span className={styles.name}>{noBreak(profile.name)}</span>!</h1>
        <p>Өнөө оройн тусгай зочин бол та ✦ {profile.company} танилцуулж байна.</p>
        <p className={styles.hint}>Барилга дээр дарж сегмент нээгээрэй. Хотыг чирж эргүүлнэ.</p>
      </section>)}

      {screen && <>
        <div className={styles.screenBackdrop} aria-hidden="true" />
        <Sweep key={screen} />
        <section className={styles.screen}>
          <div className={styles.screenInner}>
            <header className={styles.screenHead}>
              <button className={styles.iconBtn} aria-label="Хот руу буцах" onClick={() => withCurtain(() => setScreen(null))}><PixelIcon name="back" size={18} /></button>
              <div><p className={styles.kicker}>{featureById[screen].place}</p><h1>{featureById[screen].title}</h1></div>
            </header>
            {screenBody(screen)}
          </div>
        </section>
      </>}

      <nav className={styles.tabs} aria-label="Баярын хот">
        {features.map((f) => <button key={f.id} aria-current={selected === f.id || undefined} onClick={() => tabClick(f.id)}>
          <PixelIcon name={f.icon} size={22} /><span>{f.tab}</span>
        </button>)}
      </nav>

      {askOpen && !splash && (profile.question || preview) && <Dialog variant="quiz" title="" close={closeQuestion}>
        <TriviaCard question={question} sample={!profile.question} picked={picked} working={working} error={error}
          doneToday={false} onAnswer={(i) => void answer(i)} onClose={closeQuestion} />
      </Dialog>}
      {wrapped && <Wrapped name={profile.name} team={teamName} hiredOn={hiredOn} highlights={highlights} sample={sampleWrapped} close={() => withCurtain(() => setWrapped(false))} />}
    </>}
    {curtainKey > 0 && <Curtain key={curtainKey} />}
    {splash && <Splash onDone={endSplash} />}
  </main>;
}
