"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { ApiError, apiGet } from "@/lib/api";
import { fetchReveal, type TableContent } from "@/lib/games";
import type { PortalSession } from "@/lib/session";
import { mn } from "@/locales/mn";

// Нэвтэрсэн хэрэглэгчийн session: бүх route-д нэг (root layout-д байрлана).
// Токен localStorage-д 7 хоног хадгалагдана; хуудас ачаалахад /winter/me-ээр шалгана.

export type WrapUp = { title: string; value: string; people: string[] };

export type Profile = {
  name: string; company: string; hiredOn: string | null; highlights: string[];
  /** Админд зөвхөн нууц үг тохируулах дэлгэц (/admin) харагдана */
  admin?: boolean;
  department?: string;
  position?: string;
  wrapUps?: WrapUp[];
};

export const sessionKey = "newYearSession";

// Зөвхөн `pnpm dev` дээр `?preview` — backend-гүйгээр дизайныг харах жишээ профайл
const previewProfile: Profile = { name: "Болд", company: "TechPack", hiredOn: null, highlights: [] };
const previewSession: PortalSession = {
  token: "preview", expiresAt: Number.MAX_SAFE_INTEGER, user: { id: "preview", name: "Болд", email: "preview@example.com" },
};

type SessionValue = {
  session: PortalSession | null;
  profile: Profile | null;
  /** Хадгалсан session-ийг шалгаж дууссан эсэх */
  ready: boolean;
  preview: boolean;
  /** Ширээний дугаар — "table" дэлгэц нээгдэж, ширээ хуваарилагдсаны дараа л байна */
  table: number | null;
  /** Session сэргээх үеийн алдаа (сервертэй холбогдоогүй г.м.) */
  restoreError: string;
  startSession: (result: PortalSession) => Promise<void>;
  logout: () => void;
};

const SessionContext = createContext<SessionValue | null>(null);

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used inside <SessionProvider>");
  return value;
}

export default function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<PortalSession | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [ready, setReady] = useState(false);
  const [preview, setPreview] = useState(false);
  const [table, setTable] = useState<number | null>(null);
  const [restoreError, setRestoreError] = useState("");

  const startSession = useCallback(async (result: PortalSession) => {
    const data = await apiGet<Profile>("/winter/me", result.token);
    localStorage.setItem(sessionKey, JSON.stringify(result));
    setSession(result);
    setProfile(data);
    setRestoreError("");
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(sessionKey);
    setSession(null); setProfile(null); setPreview(false); setTable(null); setRestoreError("");
  }, []);

  useEffect(() => {
    let active = true;
    async function restore() {
      try {
        if (process.env.NODE_ENV !== "production" && new URLSearchParams(window.location.search).has("preview")) {
          await Promise.resolve();
          if (active) { setPreview(true); setSession(previewSession); setProfile(previewProfile); }
          return;
        }
        const stored = JSON.parse(localStorage.getItem(sessionKey) ?? "null") as PortalSession | null;
        if (!stored?.token || stored.expiresAt <= Date.now()) return;
        const data = await apiGet<Profile>("/winter/me", stored.token);
        if (active) { setSession(stored); setProfile(data); }
      } catch (reason) {
        if (!active) return;
        if (reason instanceof ApiError && reason.status === 401) localStorage.removeItem(sessionKey);
        else setRestoreError(reason instanceof ApiError ? mn.login.failed : mn.login.offline);
      } finally {
        if (active) setReady(true);
      }
    }
    void restore();
    return () => { active = false; };
  }, []);

  // Ширээний дугаар (тоймын карт, барилгын карт): ширээний дэлгэц нээгдсэний дараа, жишээ биш бол
  useEffect(() => {
    if (!session || preview || profile?.admin) return;
    let active = true;
    fetchReveal<TableContent>(session.token, "table")
      .then((r) => { if (active) setTable(r.open && !r.content.sample ? r.content.table : null); })
      .catch(() => { /* ширээний дэлгэц өөрөө алдаагаа харуулна */ });
    return () => { active = false; };
  }, [session, preview, profile?.admin]);

  return <SessionContext.Provider value={{ session, profile, ready, preview, table, restoreError, startSession, logout }}>
    {children}
  </SessionContext.Provider>;
}
