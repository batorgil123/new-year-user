"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import { ApiError, apiPost } from "@/lib/api";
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
  const emailInput = useRef<HTMLInputElement>(null);
  const passwordInput = useRef<HTMLInputElement>(null);
  const steps = useRef<HTMLDivElement>(null);
  const emailStep = useRef<HTMLDivElement>(null);
  const passwordStep = useRef<HTMLDivElement>(null);
  const focusEmail = useRef(false);
  const [error, setError] = useState(restoreError);
  const [working, setWorking] = useState(false);

  useLayoutEffect(() => {
    const viewport = steps.current;
    const activeStep = step ? passwordStep.current : emailStep.current;
    if (!viewport || !activeStep) return;

    // Keep the previous pixel height as the transition's starting point.
    const updateHeight = () => {
      viewport.style.height = `${activeStep.getBoundingClientRect().height}px`;
    };
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(activeStep);
    return () => observer.disconnect();
  }, [step]);

  useEffect(() => {
    if (step) {
      passwordInput.current?.focus({ preventScroll: true });
    } else if (focusEmail.current) {
      emailInput.current?.focus({ preventScroll: true });
      focusEmail.current = false;
    }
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
    focusEmail.current = true;
    setStep(null); setPassword(""); setConfirm(""); setShowPassword(false); setError("");
  }

  const registering = step === "register";
  const submitLabel = step
    ? working ? mn.login.signingIn : registering ? mn.login.create : mn.login.signIn
    : working ? mn.login.checking : mn.login.next;

  return <section className={styles.login} aria-labelledby="login-title"><div className={styles.loginBody}>
    <div className={styles.loginHead}>
      <p className={styles.kicker}>{mn.login.kicker}</p>
      <Image className={styles.logo} src="/techpack-logo-white.png" alt="TechPack" width={120} height={46} priority />
    </div>
    <h1 id="login-title" className={styles.loginTitle}><LitTitle size="md" /></h1>
    <p className={styles.countLabel}>{mn.show.countdown}</p>
    <BigCountdown seconds={party} doneText={mn.show.started} label={mn.show.countdown} />
    <form className={styles.form} noValidate
      onSubmit={(e) => { e.preventDefault(); void (step ? submitPassword() : checkEmail()); }}>
      <div ref={steps} className={styles.loginSteps} data-password={!!step}>
        <div ref={emailStep} className={styles.emailStep} inert={!!step}>
          <label htmlFor="login-email">{mn.login.emailLabel}</label>
          <input id="login-email" ref={emailInput} type="email" inputMode="email" autoComplete="username"
            autoCapitalize="none" spellCheck={false} placeholder={mn.login.emailPlaceholder} value={email}
            onChange={(e) => { setEmail(e.target.value); setError(""); }} />
        </div>
        <div ref={passwordStep} className={styles.passwordStep} inert={!step}>
          <div className={styles.loginActions}>
            <label htmlFor="login-password">{registering ? mn.login.newPasswordLabel : mn.login.passwordLabel}</label>
            <button type="button" className={styles.linkBtn} disabled={working} onClick={changeEmail}>{mn.login.changeEmail}</button>
          </div>
          <div className={styles.passwordField}>
            <input id="login-password" ref={passwordInput} type={showPassword ? "text" : "password"}
              autoComplete={registering ? "new-password" : "current-password"} value={password}
              maxLength={registering ? 8 : undefined}
              onChange={(e) => { setPassword(e.target.value); setError(""); }} />
            <button type="button" className={styles.linkBtn} aria-pressed={showPassword}
              onClick={() => setShowPassword((v) => !v)}>{showPassword ? mn.login.hide : mn.login.show}</button>
          </div>
          {registering && <>
            <label htmlFor="login-confirm">{mn.login.confirmLabel}</label>
            <input id="login-confirm" type={showPassword ? "text" : "password"} autoComplete="new-password" maxLength={8} value={confirm}
              onChange={(e) => { setConfirm(e.target.value); setError(""); }} />
            <p className={styles.loginNote}>{mn.login.newUser}</p>
          </>}
        </div>
      </div>
      <label className={styles.remember}>
        <input type="checkbox" checked={remember}
          onChange={(e) => { setRemember(e.target.checked); if (!e.target.checked) saveRemembered(null); }} />
        {mn.login.remember}
      </label>
      <button type="submit" className={styles.primary}
        disabled={working || (step ? !password || (registering && !confirm) : !email.trim())}>
        {!step && <MailMark />}{submitLabel}
      </button>
      {error && <p role="alert" className={styles.error}>{error}</p>}
    </form>
  </div></section>;
}
