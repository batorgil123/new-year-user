"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import CompanySheet from "@/components/city/CompanySheet";
import PixelIcon from "@/components/city/PixelIcon";
import GameDayCard from "@/components/games/GameDayCard";
import { useCity } from "@/components/portal/CityShell";
import { BigCountdown } from "@/components/portal/Countdown";
import { noBreak } from "@/components/portal/profile";
import { featureById } from "@/components/portal/routes";
import { useSession } from "@/components/portal/SessionProvider";
import styles from "@/components/portal/new-year.module.css";
import { isCompany } from "@/config/companies";

// Нүүр: хот + сонгосон барилгын карт (эсвэл мэндчилгээ, өнөөдрийн тоглоом)
export default function HomePage() {
  const router = useRouter();
  const { session, profile, preview, table } = useSession();
  const {
    selected,
    select,
    sheetCollapsed,
    closeSheet,
    restoreSheet,
    open,
    go,
    seconds,
  } = useCity();

  // Хуучин хуваалцах линк `/?tree=<id>` → `/tree/<id>`
  useEffect(() => {
    const shared = new URLSearchParams(window.location.search).get("tree");
    if (shared) router.replace(`/tree/${encodeURIComponent(shared)}`);
  }, [router]);

  if (!session || !profile) return null;
  // Компанийн самбар дээр дарвал тэр компанийн sheet
  if (isCompany(selected))
    return (
      <CompanySheet key={selected} id={selected} onClose={() => select(null)} />
    );
  const feature = selected ? featureById[selected] : null;

  const closeButton = (
    <button
      type="button"
      className={styles.iconBtn}
      aria-label="Хаах"
      onClick={closeSheet}
    >
      <PixelIcon name="close" size={16} />
    </button>
  );

  return (
    <>
      <section
        id="building-sheet"
        className={styles.sheet}
        key={feature?.id ?? "home"}
        data-collapsed={sheetCollapsed || undefined}
        inert={sheetCollapsed}
        aria-live={feature ? "polite" : undefined}
      >
        <div className={styles.sheetBody}>
          {feature ? (
            <>
              <div className={styles.sheetHead}>
                <span className={styles.sheetIcon}>
                  <PixelIcon name={feature.icon} size={26} />
                </span>
                <div>
                  <h2>{feature.title}</h2>
                </div>
                {closeButton}
              </div>
              <p>{feature.line}</p>
              {feature.id === "tower" && <BigCountdown seconds={seconds} />}
              {feature.id === "blocks" && table && (
                <p className={styles.sheetStat}>
                  Таны ширээ: <b>#{table}</b>
                </p>
              )}
              <button
                className={styles.primary}
                onClick={() => open(feature.id)}
              >
                {feature.action}
              </button>
            </>
          ) : (
            <>
              <div className={styles.greetingHead}>
                <p className={styles.kicker}>Tonight · Season 5</p>
                {closeButton}
              </div>
              <h1 className={styles.greeting}>
                Тавтай морил,{" "}
                <span className={styles.name}>{noBreak(profile.name)}</span>!
              </h1>
              <p>Өнөө оройн тусгай зочин бол та ✦ </p>
              {!preview && (
                <GameDayCard
                  token={session.token}
                  variant="home"
                  onPlay={(g) => go(`/games/${g}`)}
                />
              )}
              {/* <p className={styles.hint}>
                Барилга дээр дарж сегмент нээгээрэй. Хотыг чирж эргүүлнэ.
              </p> */}
            </>
          )}
        </div>
      </section>
      {sheetCollapsed && (
        <button
          type="button"
          className={styles.sheetRestore}
          aria-controls="building-sheet"
          aria-expanded={false}
          aria-label={`${feature?.tab ?? "Мэндчилгээ"} картыг дэлгэх`}
          onClick={restoreSheet}
        >
          <PixelIcon name="chevronUp" size={20} />
        </button>
      )}
    </>
  );
}
