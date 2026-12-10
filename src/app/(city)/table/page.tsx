"use client";

import { ScreenFrame } from "@/components/portal/CityShell";
import { Sample } from "@/components/portal/profile";
import Reveal from "@/components/portal/Reveal";
import { featureById } from "@/components/portal/routes";
import { useSession } from "@/components/portal/SessionProvider";
import type { TableContent } from "@/lib/games";
import styles from "@/components/portal/new-year.module.css";

// Your Table: баг гэж байхгүй — нэг ширээнд суух хүмүүс нэг групп
export default function TablePage() {
  const { session, profile } = useSession();
  return <ScreenFrame id="blocks">
    {session && profile && <Reveal<TableContent> token={session.token} id="table" title={featureById.blocks.title}>
      {(seat) => <>
        <section className={styles.tableHero}>
          <p className={styles.kicker}>ТАНЫ ШИРЭЭ · 2027 {seat.sample && <Sample>Жишээ ширээ</Sample>}</p>
          <h2 className={styles.tableNo}>{seat.table ? `Ширээ #${seat.table}` : "Хуваарилаагүй"}</h2>
          <div className={styles.tableStats}>
            <div><strong>{seat.members.length}</strong><span>Хүн</span></div>
            <div><strong>{seat.gameTime}</strong><span>Тоглоом</span></div>
          </div>
        </section>
        <section className={styles.card}>
          <h3>Ширээний хүмүүс</h3>
          <ul className={styles.memberGrid}>{seat.members.map((name, i) => <li key={i} data-me={name === profile.name || undefined}>
            <span aria-hidden="true">{Array.from(name)[0]}</span><strong>{name}</strong>{name === profile.name && <small>Та</small>}
          </li>)}</ul>
        </section>
      </>}
    </Reveal>}
  </ScreenFrame>;
}
