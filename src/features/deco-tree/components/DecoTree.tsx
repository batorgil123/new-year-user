"use client";

import { useState } from "react";
import type { PortalSession } from "@/lib/portal-data";
import MyTree from "./MyTree";
import VisitTree from "./VisitTree";

/** Порталын "Гацуур" screen: миний мод ↔ хамт олны мод (хуудас солихгүй, state-ээр) */
export default function DecoTree({
  session,
  initialOwnerId = null,
}: {
  session: PortalSession;
  /** Хуваалцсан линкээр (`/?tree=<id>`) орсон бол тэр хүний мод */
  initialOwnerId?: string | null;
}) {
  const [ownerId, setOwnerId] = useState<string | null>(initialOwnerId);

  if (ownerId && ownerId !== session.user.id) {
    return <VisitTree key={ownerId} session={session} ownerId={ownerId} onBack={() => setOwnerId(null)} />;
  }
  return <MyTree session={session} onVisit={setOwnerId} />;
}
