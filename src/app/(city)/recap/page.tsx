"use client";

import { useCity } from "@/components/portal/CityShell";
import { recapData } from "@/components/portal/profile";
import { useSession } from "@/components/portal/SessionProvider";
import Wrapped from "@/components/portal/Wrapped";

// Previously on MCSTechNight (Хотын ордон): таван улирлын тойм, хотын дээр гарах dialog
export default function RecapPage() {
  const { profile, table } = useSession();
  const { home } = useCity();
  if (!profile) return null;
  const { hiredOn, highlights, sample } = recapData(profile);
  return <Wrapped name={profile.name} table={table} hiredOn={hiredOn} highlights={highlights} sample={sample} company={profile.company} department={profile.department} position={profile.position} wrapUps={profile.wrapUps} close={() => home("hall")} />;
}
