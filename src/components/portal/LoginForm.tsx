"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ApiError, apiPost } from "@/lib/api";
import { devAllowed, devLogin, devUsers } from "@/lib/games";
import type { EmailCheck, PortalSession } from "@/lib/session";
import { mn } from "@/locales/mn";
import { useCity } from "./CityShell";
import { BigCountdown } from "./Countdown";
import { useSession } from "./SessionProvider";
import { LitTitle } from "./ShowSet";
import styles from "./new-year.module.css";

// Имэйл → "Үргэлжлүүлэх" → шинэ хэрэглэгч бол нууц үг үүсгэнэ, бусад нь нууц үгээрээ нэвтэрнэ.
// Амжилттай бол CityShell `?next=` (эсвэл нүүр) руу шилжүүлнэ.

// "Имэйл сануулах": зөвхөн имэйлийг энэ төхөөрөмжийн localStorage-д хадгална (нууц үгийг хэзээ ч үгүй).
// Амжилттай нэвтэрсний дараа л хадгална; гарахад (logout) устахгүй.
const rememberKey = "newYearRememberEmail";

function rememberedEmail() {
  try { return localStorage.getItem(rememberKey) ?? ""; } catch { return ""; }
}

function saveRemembered(email: string | null) {
  try {
    if (email) localStorage.setItem(rememberKey, email);
    else localStorage.removeItem(rememberKey);
  } catch { /* localStorage хаалттай */ }
}

// Нууц үгийн алхам гарахад имэйл+нууц үгийн хэсэг рүү зөөлөн, бага зэрэг удаан гүйлгэнэ
const SCROLL_MS = 750;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function scrollToForm(body: HTMLElement, form: HTMLElement) {
  const max = body.scrollHeight - body.clientHeight;
  const to = Math.min(max, Math.max(0, body.scrollTop + form.getBoundingClientRect().top - body.getBoundingClientRect().top));
  const from = body.scrollTop;
  if (Math.abs(to - from) < 2) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { body.scrollTop = to; return; }
  const start = performance.now();
  const tick = (now: number) => {
    const p = Math.min(1, (now - start) / SCROLL_MS);
    body.scrollTop = from + (to - from) * easeInOut(p);
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

// Имэйлээр нэвтрэх товчны дугтуйн тэмдэг
function MailMark() {
  return <svg className={styles.mailMark} viewBox="0 0 24 24" aria-hidden="true">
    <rect x="3" y="5.5" width="18" height="13" rx="2.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
    <path d="M4 7.5 12 13l8-5.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
  </svg>;
}

function loginError(reason: unknown) {
  if (!(reason instanceof ApiError)) return mn.login.offline;
  if (reason.status === 403) return mn.login.wrongDomain;
  // 400 (нууц үгийн дүрэм), 401 (буруу нууц үг), 409 (нууц үг аль хэдийн бий),
  // 429 (түр түгжигдсэн)-ийн тайлбарыг сервер өгнө
  if ([400, 401, 409, 429].includes(reason.status) && reason.message) return reason.message;
  return mn.login.failed;
}

export default function LoginForm() {
  const { startSession, restoreError } = useSession();
  const { party } = useCity();
  // LoginForm зөвхөн browser дээр (session шалгасны дараа) render болдог тул localStorage-ийг шууд уншина
  const [email, setEmail] = useState(rememberedEmail);
  const [remember, setRemember] = useState(() => !!rememberedEmail());
  const [step, setStep] = useState<EmailCheck["next"] | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const passwordInput = useRef<HTMLInputElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const [testUsers, setTestUsers] = useState<{ id: string; name: string; email: string }[] | null>(null);
  const [showTestUsers, setShowTestUsers] = useState(false);
  const [error, setError] = useState(restoreError);
  const [working, setWorking] = useState(false);

  // Developer mode: seed хийсэн туршилтын хэрэглэгчээр нууц үггүй нэвтрэх
  useEffect(() => {
    let active = true;
    if (devAllowed) devUsers().then((u) => { if (active) setTestUsers(u); }).catch(() => { /* API dev горимд биш */ });
    return () => { active = false; };
  }, []);

  // Нууц үгийн алхам гарсны дараа (DOM-д орсон үед): focus (гүйлгэлтгүй) + зөөлөн гүйлгэлт
  useEffect(() => {
    if (!step) return;
    passwordInput.current?.focus({ preventScroll: true });
    if (body.current && form.current) scrollToForm(body.current, form.current);
  }, [step]);

  /** Алхам 1: имэйл шинэ үү (нууц үг үүсгэнэ) эсвэл нууц үгтэй юу (нэвтэрнэ) */
  async function checkEmail() {
    if (working) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setError(mn.login.badEmail); return; }
    setWorking(true); setError("");
    try {
      const { next } = await apiPost<EmailCheck>("/auth/check", { email: email.trim() });
      setStep(next); setPassword(""); setConfirm("");
    } catch (reason) { setError(loginError(reason)); }
    finally { setWorking(false); }
  }

  /** Алхам 2: нууц үгээрээ нэвтэрнэ, эсвэл шинэ нууц үг үүсгээд нэвтэрнэ — JWT session эхэлнэ */
  async function submitPassword() {
    if (working || !step) return;
    if (step === "register") {
      if (password.length < 4 || password.length > 8) { setError(mn.login.tooShort); return; }
      if (password !== confirm) { setError(mn.login.mismatch); return; }
    }
    setWorking(true); setError("");
    try {
      const path = step === "register" ? "/auth/register" : "/auth/login";
      await startSession(await apiPost<PortalSession>(path, { email: email.trim(), password }));
      saveRemembered(remember ? email.trim().toLowerCase() : null);
    } catch (reason) {
      // Хэн нэгэн яг энэ хооронд нууц үг үүсгэсэн бол нэвтрэх алхам руу шилжинэ
      if (reason instanceof ApiError && reason.status === 409) setStep("login");
      setError(loginError(reason)); setPassword(""); setConfirm("");
      passwordInput.current?.focus();
      setWorking(false);
    }
  }

  function changeEmail() {
    setStep(null); setPassword(""); setConfirm(""); setError("");
  }

  async function testLogin(testEmail: string) {
    if (working) return;
    setWorking(true); setError("");
    try { await startSession(await devLogin(testEmail) as PortalSession); }
    catch (reason) { setError(loginError(reason)); setWorking(false); }
  }

  // Имэйлийн алхамд имэйлийн доор, нууц үгийн алхамд нууц үгийн доор
  const rememberBox = <label className={styles.remember}>
    <input type="checkbox" checked={remember}
      onChange={(e) => { setRemember(e.target.checked); if (!e.target.checked) saveRemembered(null); }} />
    {mn.login.remember}
  </label>;

  return <section className={styles.login} aria-labelledby="login-title"><div ref={body} className={styles.loginBody}>
    <div className={styles.loginHead}>
      <p className={styles.kicker}>{mn.login.kicker}</p>
      <Image className={styles.logo} src="/techpack-logo-white.png" alt="TechPack" width={120} height={46} priority />
    </div>
    <h1 id="login-title" className={styles.loginTitle}><LitTitle size="md" /></h1>
    <p className={styles.countLabel}>{mn.show.countdown}</p>
    <BigCountdown seconds={party} doneText={mn.show.started} label={mn.show.countdown} />
    {error && <p role="alert" className={styles.error}>{error}</p>}
    <form ref={form} className={styles.form} noValidate
      onSubmit={(e) => { e.preventDefault(); void (step ? submitPassword() : checkEmail()); }}>
      <label htmlFor="login-email">{mn.login.emailLabel}</label>
      <input id="login-email" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" spellCheck={false}
        placeholder={mn.login.emailPlaceholder} value={email} readOnly={!!step}
        onChange={(e) => { setEmail(e.target.value); setError(""); }} />
      {!step ? <>
        {rememberBox}
        <button type="submit" className={styles.primary} disabled={working || !email.trim()}>
          <MailMark />{working ? mn.login.checking : mn.login.next}
        </button>
      </> : <>
        {step === "register" && <p className={styles.loginNote} aria-live="polite">{mn.login.newUser}</p>}
        <label htmlFor="login-password">{step === "register" ? mn.login.newPasswordLabel : mn.login.passwordLabel}</label>
        <div className={styles.passwordField}>
          <input id="login-password" ref={passwordInput} type={showPassword ? "text" : "password"}
            autoComplete={step === "register" ? "new-password" : "current-password"} value={password}
            maxLength={step === "register" ? 8 : undefined}
            onChange={(e) => { setPassword(e.target.value); setError(""); }} />
          <button type="button" className={styles.linkBtn} aria-pressed={showPassword}
            onClick={() => setShowPassword((v) => !v)}>{showPassword ? mn.login.hide : mn.login.show}</button>
        </div>
        {step === "register" && <>
          <label htmlFor="login-confirm">{mn.login.confirmLabel}</label>
          <input id="login-confirm" type={showPassword ? "text" : "password"} autoComplete="new-password" maxLength={8} value={confirm}
            onChange={(e) => { setConfirm(e.target.value); setError(""); }} />
        </>}
        {rememberBox}
        <button type="submit" className={styles.primary}
          disabled={working || !password || (step === "register" && !confirm)}>
          {working ? mn.login.signingIn : step === "register" ? mn.login.create : mn.login.signIn}
        </button>
        <div className={styles.loginActions}>
          <button type="button" className={styles.linkBtn} disabled={working} onClick={changeEmail}>{mn.login.changeEmail}</button>
        </div>
        {step === "login" && <p className={styles.loginNote}>{mn.login.forgot}</p>}
      </>}
    </form>
    {testUsers && testUsers.length > 0 && <div className={styles.testUsers}>
      <button className={styles.secondary} aria-expanded={showTestUsers} onClick={() => setShowTestUsers((v) => !v)}>
        {mn.login.testUsers}
      </button>
      {showTestUsers && <ul aria-label={mn.login.testUsersNote}>
        {testUsers.map((u) => <li key={u.id}>
          <button className={styles.testUser} disabled={working} onClick={() => void testLogin(u.email)}>
            <strong>{u.name}</strong><small>{u.email}</small>
          </button>
        </li>)}
      </ul>}
    </div>}
  </div></section>;
}
