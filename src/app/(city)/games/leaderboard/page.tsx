"use client";

import GamesHub from "@/components/games/GamesHub";
import { useCity } from "@/components/portal/CityShell";
import { useSession } from "@/components/portal/SessionProvider";

// Тоглоомын хэсэг: онооны самбар
export default function LeaderboardPage() {
  const { session } = useSession();
  const { go, home } = useCity();
  if (!session) return null;
  return <GamesHub token={session.token} tab="board" onTab={(t) => { if (t === "today") go("/games"); }}
    onClose={() => home()} onPlay={(g) => go(`/games/${g}`)} onOpenAdmin={() => go("/organizer")} />;
}
