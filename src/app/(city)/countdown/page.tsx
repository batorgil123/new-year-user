"use client";

import type { CSSProperties } from "react";
import { ScreenFrame, useCity } from "@/components/portal/CityShell";
import { BigCountdown } from "@/components/portal/Countdown";
import {
  noBreak,
  recapData,
  Sample,
  tenure,
} from "@/components/portal/profile";
import { useSession } from "@/components/portal/SessionProvider";
import styles from "@/components/portal/new-year.module.css";

// Showtime (Central Park Tower): Шинэ он хүртэлх тоолол
export default function CountdownPage() {
  const { profile } = useSession();
  const { seconds, dusk, startMidnight } = useCity();
  if (!profile) return null;
  return (
    <ScreenFrame id="tower">
      <section
        className={styles.signFrame}
        style={{ "--dusk": dusk } as CSSProperties}
      >
        <div className={styles.countHero}>
          <div className={styles.signHead}>
            <p className={styles.kicker}>Эвент хүртэл</p>
          </div>
          <BigCountdown seconds={seconds} />
          <h2>
            Шинэ жилийн мэнд,{" "}
            <span className={styles.name}>{noBreak(profile.name)}</span>!
          </h2>
          {/* <p>{profile.company} · 00:00-д хот бүхэлдээ гэрэлтэнэ ✦</p> */}
        </div>
      </section>
      <section className={styles.card}>
        <div className={styles.cardHead}>
          <h3>Ажилласан хугацаа</h3>
          {!profile.hiredOn && <Sample />}
        </div>
        <strong className={styles.metric}>
          {tenure(recapData(profile).hiredOn)}
        </strong>
      </section>
      <button className={styles.secondary} onClick={startMidnight}>
        ✦ Салют буудуулах ✦
      </button>
    </ScreenFrame>
  );
}
