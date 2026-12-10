"use client";

import DecoTree from "@/features/deco-tree/components/DecoTree";
import { ScreenFrame } from "@/components/portal/CityShell";
import { useSession } from "@/components/portal/SessionProvider";

// Centre Stage: өөрийн гацуур
export default function TreePage() {
  const { session } = useSession();
  return <ScreenFrame id="tree">{session && <DecoTree session={session} initialOwnerId={null} />}</ScreenFrame>;
}
