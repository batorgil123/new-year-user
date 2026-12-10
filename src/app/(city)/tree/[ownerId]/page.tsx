"use client";

import { useParams } from "next/navigation";
import DecoTree from "@/features/deco-tree/components/DecoTree";
import { ScreenFrame } from "@/components/portal/CityShell";
import { useSession } from "@/components/portal/SessionProvider";

// Хуваалцсан линк `/tree/<ownerId>`: тэр хүний гацуур
export default function SharedTreePage() {
  const { ownerId } = useParams<{ ownerId: string }>();
  const { session } = useSession();
  return <ScreenFrame id="tree">
    {session && <DecoTree key={ownerId} session={session} initialOwnerId={decodeURIComponent(ownerId)} />}
  </ScreenFrame>;
}
