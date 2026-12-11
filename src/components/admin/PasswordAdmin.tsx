"use client";

import { useEffect, useRef, useState } from "react";
import { ApiError, apiGet, apiPost } from "@/lib/api";
import { mn } from "@/locales/mn";
import portal from "@/components/portal/new-year.module.css";
import styles from "./password-admin.module.css";

// Админы ганц дэлгэц: хэрэглэгчийг имэйлээр хайж олоод нэр, нууц үгийг нь тохируулж өгнө.
// Эрхийг сервер хүсэлт бүрт шалгана (AdminGuard).

const t = mn.passwordAdmin;
type Found = { id: string; name: string; email: string; admin: boolean; hasPassword: boolean };

const message = (e: unknown) =>
  e instanceof ApiError && e.status === 403 ? (e.message || t.forbidden)
    : e instanceof ApiError && e.status === 400 && e.message ? e.message
      : t.error;

export default function PasswordAdmin({ token, onLogout }: { token: string; onLogout: () => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Found[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [picked, setPicked] = useState<Found | null>(null);
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [name, setName] = useState("");
  const [nameBusy, setNameBusy] = useState(false);
  const [nameError, setNameError] = useState("");
  const [nameDone, setNameDone] = useState("");
  const passwordInput = useRef<HTMLInputElement>(null);

  // Бичих зогсонгуут (300ms) хайна; хуучин хариу шинийг дарахгүй
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    let active = true;
    const id = window.setTimeout(() => {
      setSearching(true);
      apiGet<Found[]>(`/admin/users?email=${encodeURIComponent(q)}`, token)
        .then((r) => { if (active) { setResults(r); setError(""); } })
        .catch((e: unknown) => { if (active) setError(message(e)); })
        .finally(() => { if (active) setSearching(false); });
    }, 300);
    return () => { active = false; window.clearTimeout(id); };
  }, [query, token]);

  function pick(user: Found) {
    setPicked(user); setPassword(""); setError(""); setDone("");
    setName(user.name); setNameError(""); setNameDone("");
    window.setTimeout(() => passwordInput.current?.focus(), 0);
  }

  async function saveName() {
    if (!picked || nameBusy) return;
    const clean = name.trim().replace(/\s+/g, " ");
    if (!clean || clean.length > 60) { setNameError(t.nameInvalid); return; }
    setNameBusy(true); setNameError(""); setNameDone("");
    try {
      const r = await apiPost<{ ok: true; name: string }>(`/admin/users/${encodeURIComponent(picked.id)}/name`, { name: clean }, token);
      setName(r.name);
      setNameDone(t.nameSaved(r.name));
      setPicked({ ...picked, name: r.name });
      setResults((list) => list && list.map((u) => (u.id === picked.id ? { ...u, name: r.name } : u)));
    } catch (e) { setNameError(message(e)); }
    finally { setNameBusy(false); }
  }

  async function save() {
    if (!picked || busy) return;
    if (password.length < 4 || password.length > 8) { setError(t.tooShort); return; }
    setBusy(true); setError("");
    try {
      await apiPost<{ ok: true }>(`/admin/users/${encodeURIComponent(picked.id)}/password`, { password }, token);
      setDone(t.saved(picked.email));
      setPicked({ ...picked, hasPassword: true });
    } catch (e) { setError(message(e)); }
    finally { setBusy(false); }
  }

  const shown = query.trim().length >= 2 ? results : null;

  return <main className={styles.page}>
    <section className={`${portal.card} ${styles.panel}`} aria-labelledby="pw-admin-title">
      <header className={styles.head}>
        <div>
          <p className={portal.kicker}>{t.kicker}</p>
          <h1 id="pw-admin-title" className={styles.title}>{t.title}</h1>
        </div>
        <button type="button" className={portal.secondary} onClick={onLogout}>{t.logout}</button>
      </header>

      {!picked ? <>
        <div className={portal.form}>
          <label htmlFor="pw-admin-search">{t.searchLabel}</label>
          <input id="pw-admin-search" type="search" inputMode="email" autoComplete="off" autoCapitalize="none" spellCheck={false}
            placeholder={t.searchPlaceholder} value={query} autoFocus
            onChange={(e) => { setQuery(e.target.value); setDone(""); }} />
        </div>
        {error && <p role="alert" className={portal.error}>{error}</p>}
        {done && <p role="status" className={styles.done}>{done}</p>}
        {!shown ? <p className={portal.loginNote}>{t.searchHint}</p>
          : searching && !shown.length ? <p className={portal.loginNote}>{t.searching}</p>
            : !shown.length ? <p className={portal.loginNote}>{t.none}</p>
              : <ul className={styles.results} aria-busy={searching || undefined}>
                {shown.map((u) => <li key={u.id}>
                  <button type="button" className={portal.testUser} onClick={() => pick(u)}>
                    <strong>{u.email}</strong>
                    <small>{u.name} · {u.admin ? t.admin : u.hasPassword ? t.hasPassword : t.noPassword}</small>
                  </button>
                </li>)}
              </ul>}
      </> : <div className={styles.picked}>
        <div className={styles.person}>
          <strong>{picked.email}</strong>
          <small>{picked.name} · {picked.hasPassword ? t.hasPassword : t.noPassword}</small>
        </div>
        <form className={portal.form} noValidate onSubmit={(e) => { e.preventDefault(); void saveName(); }}>
          <label htmlFor="pw-admin-name">{t.nameLabel}</label>
          <input id="pw-admin-name" type="text" autoComplete="off" maxLength={60}
            value={name} onChange={(e) => { setName(e.target.value); setNameError(""); setNameDone(""); }} />
          {nameError && <p role="alert" className={portal.error}>{nameError}</p>}
          {nameDone && <p role="status" className={styles.done}>{nameDone}</p>}
          <button type="submit" className={portal.secondary}
            disabled={nameBusy || !name.trim() || name.trim().replace(/\s+/g, " ") === picked.name}>
            {nameBusy ? t.saving : t.saveName}
          </button>
        </form>
        <form className={portal.form} noValidate onSubmit={(e) => { e.preventDefault(); void save(); }}>
        {done ? <p role="status" className={styles.done}>{done}</p> : <>
          <label htmlFor="pw-admin-password">{t.newPassword}</label>
          <div className={portal.passwordField}>
            <input id="pw-admin-password" ref={passwordInput} type={show ? "text" : "password"} autoComplete="new-password" maxLength={8}
              value={password} onChange={(e) => { setPassword(e.target.value); setError(""); }} />
            <button type="button" className={portal.linkBtn} aria-pressed={show} onClick={() => setShow((v) => !v)}>
              {show ? t.hide : t.show}
            </button>
          </div>
          {error && <p role="alert" className={portal.error}>{error}</p>}
          <button type="submit" className={portal.primary} disabled={busy || !password}>{busy ? t.saving : t.save}</button>
        </>}
        </form>
        <button type="button" className={portal.secondary} disabled={busy || nameBusy}
          onClick={() => { setPicked(null); setPassword(""); setError(""); }}>{t.back}</button>
      </div>}
    </section>
  </main>;
}
