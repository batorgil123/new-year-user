"use client";

import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react";
import Image from "next/image";
import { ApiError, apiGet, apiPost } from "@/lib/api";
import type { PortalSession } from "@/lib/portal-data";
import styles from "./winter.module.css";

type Question = { day: string; prompt: string; options: string[] };
type Profile = {
  name: string; company: string; team: string | null; teammates: string[];
  hiredOn: string | null; highlights: string[]; question: Question | null;
};
type Letter = { id: string; author: string; message: string };
type Tab = "home" | "letters" | "guide" | "team";
const sessionKey = "galaxyUserSession";
const tabs: { id: Tab; label: string; icon: string }[] = [
  { id: "home", label: "Нүүр", icon: "⌂" },
  { id: "letters", label: "Гацуур", icon: "✦" },
  { id: "guide", label: "Хөтөч", icon: "◷" },
  { id: "team", label: "Миний баг", icon: "◇" },
];
const ornaments = [
  { icon: "✦", x: 50, y: 28 },
  { icon: "✉", x: 36, y: 49 },
  { icon: "❋", x: 64, y: 49 },
  { icon: "✧", x: 23, y: 73 },
  { icon: "❄", x: 50, y: 73 },
  { icon: "◆", x: 77, y: 73 },
];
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
const mockLetters: Letter[] = [
  ["Ану", "Энэ жил хамтдаа олон сайхан дурсамж бүтээлээ. Баярлалаа!"],
  ["Тэмүү", "Шинэ онд та бүхний санаа бүхэн амжилттай хэрэгжих болтугай."],
  ["Nova", "Хэцүү үед нэгнээ дэмждэг сайхан хамт олондоо баярлалаа."],
  ["Номи", "Таван жилийн ойн баярын мэнд! Дараагийн аяллаа хамтдаа эхэлье."],
  ["Саруул", "Өдөр бүр ажлыг илүү хөгжилтэй болгодог та нартаа баярлалаа."],
  ["Frost", "Ирэх он бидэнд шинэ сорилт, олон инээмсэглэл авчраг."],
  ["Билгээ", "Хийсэн ажлаараа бахархаж, хамтдаа баяраа тэмдэглэцгээе."],
  ["Хулан", "Та бүхэнд дулаахан дурсамж, аз жаргалтай шинэ он хүсье!"],
  ["Orion", "Шинэ санааг үргэлж дэмждэг хамт олондоо талархъя."],
  ["Мөнхөө", "Биднийг нэг баг болгосон жижиг сайхан мөч бүхэнд баярлалаа."],
  ["Цасхан", "Ирэх жил уулзалт бүр сайхан мэдээгээр эхлэг."],
  ["Од", "TechPack-ийн дараагийн таван жил гэрэлтэй байг!"],
].map(([author, message], index) => ({ id: `mock-${index}`, author, message }));
const snowflakes = Array.from({ length: 34 }, (_, i) => ({
  left: `${(i * 37 + 11) % 100}%`,
  size: 2 + (i * 7) % 4,
  duration: `${9 + (i * 13) % 11}s`,
  delay: `${-((i * 29) % 20)}s`,
  drift: `${((i * 17) % 40) - 20}px`,
}));
const mockHiredOn = "2022-03-14";
const mockHighlights = [
  "Энэ жил 12 төсөл амжилттай хүлээлгэн өглөө 🚀",
  "Хамт олондоо 48 удаа тусалж, дэмжлэг үзүүлсэн",
  "Шинэ системийг 3 сарын дотор нэвтрүүлэхэд гол үүрэг гүйцэтгэсэн",
  "Хамгийн их \"Баярлалаа\" сонссон 5 хүний нэг ✦",
];
const mockGames = [
  { icon: "❄", title: "Цасан бөмбөг", text: "Багаараа өрсөлдөх хурдны тоглоом · 19:30" },
  { icon: "✦", title: "Шинэ жилийн квиз", text: "TechPack-ийн 5 жилийн түүх, 20 асуулт" },
  { icon: "◆", title: "Нууц Санта", text: "Бэлгээ солилцох · 20:00" },
];
const mockQuestion: Question = {
  day: "mock",
  prompt: "2026 онд TechPack-д тохиолдсон хамгийн дурсамжтай мөч аль нь вэ?",
  options: ["Багийн аялал", "Том төсөл хүлээлгэн өгсөн өдөр", "Шинэ хамт олонтой танилцсан нь", "Оффисын баярууд"],
};
const storyIcons = ["🚀", "🤝", "⚙️", "💛", "🎄", "✨"];
const treeLights = [[48, 27], [42, 36], [58, 41], [35, 47], [51, 50], [68, 55], [29, 59], [43, 65], [61, 68], [75, 70], [24, 76], [39, 80], [55, 81], [70, 83], [52, 33], [45, 44], [62, 50], [38, 56], [56, 60], [33, 70], [66, 74], [48, 76], [20, 84], [80, 86], [30, 86], [62, 88]];

const dateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ulaanbaatar", year: "numeric", month: "2-digit", day: "2-digit",
});

function tenure(hiredOn: string) {
  const parts = Object.fromEntries(dateFormat.formatToParts().map(({ type, value }) => [type, Number(value)]));
  const [year, month, day] = hiredOn.split("-").map(Number);
  const months = Math.max(0, (parts.year - year) * 12 + parts.month - month - Number(parts.day < day));
  if (months === 0) return "1 сараас бага";
  return [months >= 12 ? `${Math.floor(months / 12)} жил` : "", months % 12 ? `${months % 12} сар` : ""].filter(Boolean).join(" ");
}

function Dialog({ children, title, close, festive = false, variant }: { children: ReactNode; title: string; close?: () => void; festive?: boolean; variant?: "story" | "compose" | "letter" | "quiz" }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} className={[styles.dialog, festive && styles.festiveDialog, variant === "story" && styles.storyDialog, variant === "compose" && styles.composeDialog, variant === "letter" && styles.letterDialog, variant === "quiz" && styles.quizDialog].filter(Boolean).join(" ")} onCancel={(event) => { event.preventDefault(); close?.(); }}>
    {festive && <div className={styles.letterFrame} aria-hidden="true">
      <span>✦</span><span>❄</span><span>✧</span><span>✦</span>
    </div>}
    <header>{title && <h2>{title}</h2>}{close && <button aria-label="Хаах" onClick={close}>×</button>}</header>
    {children}
  </dialog>;
}

// Зураасаар (Бат-Оргил, TechPack-д) мөр тасрахгүй байлгах
const noBreak = (text: string) => text.replace(/-/g, "\u2011");

function todayLabel() {
  const parts = Object.fromEntries(dateFormat.formatToParts(new Date()).map(({ type, value }) => [type, Number(value)]));
  return `${parts.month} сарын ${parts.day}`;
}

const newYear = Date.parse("2027-01-01T00:00:00+08:00");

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

function NewYearCountdown() {
  const [seconds, setSeconds] = useState<number | null>(null);
  useEffect(() => {
    const update = () => setSeconds(Math.max(0, Math.ceil((newYear - Date.now()) / 1000)));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);
  const remaining = seconds ?? 0;
  const units = [
    ["Өдөр", Math.floor(remaining / 86400)],
    ["Цаг", Math.floor(remaining / 3600) % 24],
    ["Мин", Math.floor(remaining / 60) % 60],
    ["Сек", remaining % 60],
  ] as const;
  return <>
    <p className={styles.countLabel}>Шинэ он хүртэл</p>
    <div className={styles.countdown}>
      {units.map(([label, value]) => <div key={label}><strong aria-label={seconds === null ? "–" : String(value)}>{seconds === null ? "–" : <RollingNumber value={value} />}</strong><span>{label}</span></div>)}
    </div>
  </>;
}

export default function WinterGalaxy() {
  const [session, setSession] = useState<PortalSession | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>("home");
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);
  const [letters, setLetters] = useState<Letter[]>([]);
  const [letterError, setLetterError] = useState("");
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState<Letter | null>(null);
  const [writing, setWriting] = useState(false);
  const [message, setMessage] = useState("");
  const [nickname, setNickname] = useState("");
  const [story, setStory] = useState<number | null>(null);
  // Түр: апп руу орох бүрд өдрийн асуултыг харуулна
  const [askOpen, setAskOpen] = useState(true);
  const [picked, setPicked] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    async function restore() {
      try {
        const stored = JSON.parse(localStorage.getItem(sessionKey) ?? "null") as PortalSession | null;
        if (!stored?.token || stored.expiresAt <= Date.now()) return;
        const data = await apiGet<Profile>("/winter/me", stored.token);
        if (active) { setSession(stored); setProfile(data); }
      } catch (reason) {
        if (!active) return;
        if (reason instanceof ApiError && reason.status === 401) localStorage.removeItem(sessionKey);
        else setError("Порталтай холбогдож чадсангүй. Дахин оролдоно уу.");
      } finally {
        if (active) setReady(true);
      }
    }
    void restore();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (tab !== "letters" || !session) return;
    let active = true;
    apiGet<Letter[]>("/winter/letters", session.token).then((items) => {
      if (active) { setLetters(items); setLetterError(""); }
    }).catch(() => { if (active) setLetterError("Захидал татахад алдаа гарлаа."); });
    return () => { active = false; };
  }, [session, tab]);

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
    } catch (reason) {
      setError(reason instanceof ApiError && reason.status === 401
        ? "Бүртгэлтэй ажлын имэйлээ шалгана уу." : "Порталтай холбогдож чадсангүй.");
    } finally { setWorking(false); }
  }

  function logout() {
    localStorage.removeItem(sessionKey);
    setSession(null); setProfile(null); setTab("home"); setError(""); setAskOpen(true); setPicked(null);
    setLetters([]); setPage(0); setMessage(""); setNickname(""); setLetterError("");
  }

  async function answer(choice: number) {
    if (!profile || !session || working || picked !== null) return;
    setPicked(choice); setError("");
    if (!profile.question) return;
    setWorking(true);
    try {
      await apiPost("/winter/answer", { day: profile.question.day, choice }, session.token);
    } catch {
      setPicked(null);
      setError("Хариултыг хадгалж чадсангүй. Дахин оролдоно уу.");
    } finally { setWorking(false); }
  }

  function closeQuestion() {
    if (picked !== null && profile?.question) setProfile({ ...profile, question: null });
    setAskOpen(false); setPicked(null); setError("");
  }

  async function postLetter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || working || !message.trim() || !nickname.trim()) return;
    setWorking(true); setLetterError("");
    try {
      const letter = await apiPost<Letter>("/winter/letters", { message, nickname: nickname.trim() }, session.token);
      setLetters((items) => [letter, ...items.filter((item) => item.id !== letter.id)]);
      setPage(0); setMessage(""); setWriting(false);
    } catch (reason) { setLetterError(reason instanceof ApiError ? reason.message : "Захидлыг хадгалж чадсангүй."); }
    finally { setWorking(false); }
  }

  const shownLetters = [...letters, ...mockLetters.slice(0, Math.max(0, 12 - letters.length))];
  const pageCount = Math.ceil(shownLetters.length / 6);
  const mockTeamIndex = Array.from(profile?.name ?? "").reduce((sum, char) => sum + (char.codePointAt(0) ?? 0), 0) % mockTeams.length;
  const sampleTeam = mockTeams[mockTeamIndex];
  const letterPage = Math.min(page, pageCount - 1);
  const hiredOn = profile?.hiredOn || mockHiredOn;
  const highlights = profile?.highlights.length ? profile.highlights : mockHighlights;
  const slides = [
    { title: "TechPack дахь аялал", text: tenure(hiredOn) },
    ...highlights.map((text) => ({ title: "Жилийн онцлох мөч", text })),
  ];

  return <main className={styles.portal}>
    <div className={styles.sky} aria-hidden="true" />
    <div className={styles.snow} aria-hidden="true">
      {snowflakes.map((f, i) => <i key={i} style={{ left: f.left, width: f.size, height: f.size, animationDuration: f.duration, animationDelay: f.delay, "--drift": f.drift } as CSSProperties} />)}
    </div>
    <div className={styles.shell}>
      <header className={styles.top}>
        <Image src="/techpack-logo-white.png" alt="TechPack" width={138} height={40} priority />
        {session ? <button className={styles.quiet} onClick={logout}>Гарах</button> : <span className={styles.yearChip}>2022 — 2027</span>}
      </header>
      {!ready ? <p role="status">Уншиж байна…</p> : !profile ? (
        <div className={styles.loginWrap}>
          <div className={styles.garland} aria-hidden="true">
            {Array.from({ length: 12 }, (_, index) => <i key={index} style={{ top: 8 + Math.sin((index % 4) * Math.PI / 3) * 14, animationDelay: `${index * -.24}s` }} />)}
          </div>
        <section className={styles.login}>
          <div className={styles.snowCap} aria-hidden="true" />
          <div className={styles.hanging} aria-hidden="true">✦</div>
          <h1><strong>5</strong> жилийн ой</h1>
          <p>TechPack-ийн 5 жилийн ой, шинэ жилийн баярт тавтай морил.</p>
          <NewYearCountdown />
          <form onSubmit={login} className={styles.form}>
            <label htmlFor="winter-email">Ажлын имэйл</label>
            <input id="winter-email" type="email" autoComplete="email" placeholder="name@example.com" required value={email} onChange={(e) => setEmail(e.target.value)} />
            {error && <p role="alert">{error}</p>}
            <button className={styles.primary} disabled={working}>{working ? "Нэвтэрч байна…" : "Нэвтрэх"}</button>
          </form>
        </section>
        <div className={styles.snowGround} aria-hidden="true">
          <svg viewBox="0 0 400 140" preserveAspectRatio="none">
            <defs>
              <linearGradient id="sg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c9dcf5" /><stop offset="1" stopColor="#7d93c4" /></linearGradient>
              <linearGradient id="sg2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f4faff" /><stop offset="1" stopColor="#c3d6f2" /></linearGradient>
            </defs>
            <path d="M0 70 C60 40 110 55 160 62 C220 70 260 30 320 40 C360 46 385 58 400 52 V140 H0Z" fill="url(#sg1)" opacity=".45" />
            <g fill="#2a3d6b" opacity=".55">
              <path d="M62 64 l10 -26 l10 26z M66 52 l6 -16 l6 16z" /><path d="M300 46 l12 -30 l12 30z M305 32 l7 -18 l7 18z" /><path d="M340 50 l8 -20 l8 20z" />
            </g>
            <path d="M0 98 C50 80 100 88 150 94 C210 101 250 78 300 82 C345 86 375 96 400 90 V140 H0Z" fill="url(#sg2)" opacity=".9" />
            <path d="M0 120 C70 108 130 116 200 112 C270 108 330 118 400 112 V140 H0Z" fill="#ffffff" />
          </svg>
          <div className={styles.groundSparkles}>{Array.from({ length: 10 }, (_, i) => <i key={i} style={{ left: `${(i * 37 + 7) % 96}%`, bottom: `${8 + (i * 13) % 40}px`, animationDelay: `${-(i % 5) * .5}s` }} />)}</div>
        </div>
        <footer className={styles.loginFooter}><p>Шинэ оны мэнд · 5 YEARS TOGETHER</p></footer>
        </div>
      ) : <>
        {tab === "home" && <>
          <section className={styles.hero}>
            <div className={styles.snowCap} aria-hidden="true" />
            <div className={styles.hanging} aria-hidden="true">✦</div>
            <span className={styles.heroFive} aria-hidden="true">5</span>
            <p className={styles.kicker}>TECHPACK</p>
            <h1>Шинэ жилийн мэнд,<span className={styles.name}>{noBreak(profile.name)}!</span></h1>
            <p className={styles.company}>{profile.company} · Шинэ оны мэнд 2027 ✦</p>
            <NewYearCountdown />
          </section>
          <div className={styles.cards}>
            <section className={styles.card} data-icon="✦">
              <h2>Ажилласан хугацаа</h2>
              <strong className={styles.metric}>{tenure(hiredOn)}</strong>
            </section>
            <section className={styles.card} data-icon="❄">
              <h2>Таны жилийн тойм</h2>
              <p>Энэ жилийн онцлох {highlights.length} мөчөө эргэн хараарай.</p>
              <button className={styles.primary} onClick={() => setStory(0)}>Тойм үзэх</button>
            </section>
          </div>
        </>}
        {tab === "letters" && <section className={styles.letters}>
          <h1>Дурсамжийн мод</h1>
          <p>Хамт олныхоо захидлыг гацуураас нээж уншаарай.</p>
          <div className={styles.tree}>
            <div className={styles.treeAura} aria-hidden="true" />
            <div className={styles.treeShape} aria-hidden="true"><span>✦</span></div>
            <div className={styles.gifts} aria-hidden="true"><i /><i /><i /></div>
            <div className={styles.treeLights} aria-hidden="true">
              {treeLights.map(([x, y], i) => <i key={i} style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${-(i % 5) * .42}s` }} />)}
            </div>
            <div className={styles.ornaments}>
              {shownLetters.slice(letterPage * 6, letterPage * 6 + 6).map((letter, i) => (
                <button key={letter.id} style={{ left: `${ornaments[i].x}%`, top: `${ornaments[i].y}%` }} onClick={() => setOpen(letter)} aria-label={`${letter.author}-ийн захидлыг нээх`}>
                  <span aria-hidden="true">{ornaments[i].icon}</span><small>{letter.author}</small>
                </button>
              ))}
            </div>
          </div>
          <div className={styles.pager}>
            <button aria-label="Өмнөх хуудас" disabled={letterPage === 0} onClick={() => setPage(letterPage - 1)}>‹</button>
            <span aria-live="polite">{letterPage + 1} / {pageCount}</span>
            <button aria-label="Дараагийн хуудас" disabled={letterPage + 1 >= pageCount} onClick={() => setPage(letterPage + 1)}>›</button>
          </div>
          {letterError && !writing && <p role="alert">{letterError}</p>}
          <button className={styles.primary} onClick={() => { setWriting(true); setLetterError(""); }}>Захидал бичих</button>
        </section>}
        {tab === "guide" && <section className={styles.content}>
          <h1>Баярын хөтөч</h1>
          <div className={styles.cards}>
            <section className={styles.card} data-icon="◷">
              <h2>Хөтөлбөр</h2>
              <ol className={styles.agenda}>{mockProgram.map(({ time, title }) => <li key={time}><time>{time}</time><span>{title}</span></li>)}</ol>
            </section>
            <section className={styles.card} data-icon="❋"><h2>Тоглоом</h2>
              <ul className={styles.games}>{mockGames.map((g) => <li key={g.title}><span aria-hidden="true">{g.icon}</span><div><strong>{g.title}</strong><small>{g.text}</small></div></li>)}</ul>
            </section>
          </div>
        </section>}
        {tab === "team" && (() => {
          const teamName = profile.team || sampleTeam.name;
          const members = profile.team ? profile.teammates : [profile.name, ...sampleTeam.members];
          return <section className={styles.content}>
            <h1>Миний баг</h1>
            <section className={styles.teamHero}>
              <div className={styles.snowCap} aria-hidden="true" />
              <svg className={styles.constellation} viewBox="0 0 200 120" aria-hidden="true">
                <polyline points="18,90 58,52 96,70 138,28 182,46" />
                {[[18, 90], [58, 52], [96, 70], [138, 28], [182, 46]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i === 3 ? 4 : 2.6} />)}
              </svg>
              <p className={styles.kicker}>ТАНЫ БАГ · <b>2027</b></p>
              <h2 className={styles.teamName}>{teamName}</h2>
              <div className={styles.teamStats}>
                <div><strong>{members.length}</strong><span>Гишүүн</span></div>
                <div><strong>19:30</strong><span>Тоглоом</span></div>
                <div><strong>#{(mockTeamIndex + 1) * 3}</strong><span>Ширээ</span></div>
              </div>
            </section>
            <section className={styles.card} data-icon="◇">
              <h2>Багийн гишүүд</h2>
              <ul className={styles.memberGrid}>{members.map((name, i) => <li key={i} data-me={name === profile.name || undefined}>
                <span aria-hidden="true">{Array.from(name)[0]}</span><strong>{name}</strong>{name === profile.name && <small>Та</small>}
              </li>)}</ul>
            </section>
          </section>;
        })()}
        <nav className={styles.nav} aria-label="Баярын портал">
          {tabs.map((item) => <button key={item.id} aria-current={tab === item.id ? "page" : undefined} onClick={() => setTab(item.id)}>
            <span aria-hidden="true">{item.icon}</span>{item.label}
          </button>)}
        </nav>
        {askOpen && <Dialog variant="quiz" title="" close={closeQuestion}>
          <div className={styles.quizSnow} aria-hidden="true">{snowflakes.slice(0, 22).map((f, i) => <i key={i} style={{ left: f.left, width: f.size + 1, height: f.size + 1, animationDuration: `${4 + (i % 5)}s`, animationDelay: f.delay, "--drift": f.drift } as CSSProperties} />)}</div>
          <div className={styles.quiz}>
            <div className={styles.quizBadge} aria-hidden="true">🎄</div>
            <p className={styles.quizDate}>{todayLabel()}</p>
            {picked === null ? <>
              <h3 className={styles.quizPrompt}>{noBreak((profile.question ?? mockQuestion).prompt)}</h3>
              <div className={styles.choices}>{(profile.question ?? mockQuestion).options.map((option, i) =>
                <button key={option} disabled={working} onClick={() => void answer(i)}>
                  <span aria-hidden="true">{String.fromCharCode(65 + i)}</span>{option}
                </button>
              )}</div>
              {error && <p role="alert">{error}</p>}
            </> : <div className={styles.quizDone}>
              <div className={styles.confetti} aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} />)}</div>
              <strong>Баярлалаа! ✦</strong>
              <p><b>{(profile.question ?? mockQuestion).options[picked]}</b></p>
              <button className={styles.primary} disabled={working} onClick={closeQuestion}>{working ? "Хадгалж байна…" : "Хаах"}</button>
            </div>}
          </div>
        </Dialog>}
        {open && <Dialog variant="letter" title="Гацуурын захидал" close={() => setOpen(null)}>
          <div className={styles.letterCard}>
            <span className={styles.letterBadge} aria-hidden="true">{ornaments[Math.max(0, shownLetters.indexOf(open)) % ornaments.length].icon}</span>
            <p className={styles.letter}>{open.message}</p>
            <div className={styles.letterFrom}><span aria-hidden="true">{Array.from(open.author)[0]}</span><div><small>Илгээсэн</small><strong>{open.author}</strong></div></div>
          </div>
          <button className={styles.primary} onClick={() => setOpen(null)}>Баярлалаа ✦</button>
        </Dialog>}
        {writing && <Dialog variant="compose" title="Гацуурт захидал өлгөх" close={() => setWriting(false)}>
          <p className={styles.composeLead}>Хамт олондоо дулаан үг үлдээгээрэй. Захидал тань гацуур дээр чимэглэл болж өлгөгдөнө.</p>
          <form className={styles.form} onSubmit={postLetter}>
            <div className={styles.fieldHead}><label htmlFor="winter-nickname">Таны хоч</label><span>{Array.from(nickname).length}/7</span></div>
            <input id="winter-nickname" autoComplete="nickname" placeholder="Цасхан" required value={nickname}
              onChange={(e) => setNickname(Array.from(e.target.value).slice(0, 7).join(""))} />
            <div className={styles.fieldHead}><label htmlFor="winter-letter">Хамт олондоо хэлэх сайхан үг</label><span>{message.length}/500</span></div>
            <textarea id="winter-letter" required maxLength={500} rows={5} placeholder="Шинэ онд хамт олондоо хүсэх үгээ бичээрэй…" value={message} onChange={(e) => setMessage(e.target.value)} />
            {letterError && <p role="alert">{letterError}</p>}
            <button className={styles.primary} disabled={working || !message.trim() || !nickname.trim()}>{working ? "Илгээж байна…" : "✦ Гацуурт өлгөх"}</button>
          </form>
        </Dialog>}
        {story !== null && <Dialog variant="story" title="Таны жилийн тойм" close={() => setStory(null)}>
          <div className={styles.story} key={story}>
            <div className={styles.progress}>{slides.map((slide, i) => <span key={i} data-active={i <= story} />)}</div>
            <span className={styles.storyFive} aria-hidden="true">{story === 0 ? "5" : "✦"}</span>
            <div className={styles.storyIcon} aria-hidden="true">{storyIcons[story % storyIcons.length]}</div>
            <p className={styles.kicker}>{slides[story].title}</p>
            <strong>{slides[story].text}</strong>
            <p className={styles.storyFoot}>TechPack · 2026 → 2027</p>
            <button className={styles.tapPrev} aria-label="Өмнөх хэсэг" disabled={story === 0} onClick={() => setStory(story - 1)} />
            <button className={styles.tapNext} aria-label="Дараагийн хэсэг" disabled={story === slides.length - 1} onClick={() => setStory(story + 1)} />
          </div>
          <div className={styles.pager}>
            <button aria-label="Өмнөх хэсэг" disabled={story === 0} onClick={() => setStory(story - 1)}>‹</button>
            <span>{story + 1} / {slides.length}</span>
            {story === slides.length - 1
              ? <button className={styles.primary} onClick={() => setStory(null)}>Дуусгах ✦</button>
              : <button aria-label="Дараагийн хэсэг" onClick={() => setStory(story + 1)}>›</button>}
          </div>
        </Dialog>}
      </>}
    </div>
  </main>;
}
