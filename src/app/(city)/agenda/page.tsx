"use client";

import PixelIcon, { type IconName } from "@/components/city/PixelIcon";
import { ScreenFrame } from "@/components/portal/CityShell";
import { Sample } from "@/components/portal/profile";
import Reveal from "@/components/portal/Reveal";
import { featureById } from "@/components/portal/routes";
import { useSession } from "@/components/portal/SessionProvider";
import TableSeat from "@/components/portal/TableSeat";
import type { AgendaContent } from "@/lib/games";
import styles from "@/components/portal/new-year.module.css";

// Run of Show: өнөө оройн хөтөлбөр, тоглоомын цаг
export default function AgendaPage() {
  const { session } = useSession();
  return <ScreenFrame id="neighbour">
    {session && <Reveal<AgendaContent> token={session.token} id="agenda" title={featureById.neighbour.title}>
      {(agenda) => <>
        <section className={styles.card}>
          <div className={styles.cardHead}><h3>Хөтөлбөр</h3>{agenda.sample && <Sample />}</div>
          <ol className={styles.agenda}>{agenda.program.map(({ time, title }) => <li key={time}><time>{time}</time><span>{title}</span></li>)}</ol>
        </section>
        <section className={styles.card}>
          <div className={styles.cardHead}><h3>Тоглоом</h3>{agenda.sample && <Sample />}</div>
          <ul className={styles.games}>{agenda.games.map((g) => <li key={g.title}><span aria-hidden="true"><PixelIcon name={g.icon as IconName} size={22} /></span><div><strong>{g.title}</strong><small>{g.text}</small></div></li>)}</ul>
        </section>
      </>}
    </Reveal>}
    <TableSeat />
  </ScreenFrame>;
}
