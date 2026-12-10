"use client";

import OrganizerAdmin from "@/components/games/OrganizerAdmin";
import { useCity } from "@/components/portal/CityShell";
import { useSession } from "@/components/portal/SessionProvider";

// Зохион байгуулагчийн хэсэг (эрхийг backend OrganizerGuard шалгана)
export default function OrganizerPage() {
  const { session } = useSession();
  const { go } = useCity();
  if (!session) return null;
  return <OrganizerAdmin token={session.token} meId={session.user.id} onClose={() => go("/games")} />;
}
