"use client";

import GamesHub from "@/components/games/GamesHub";
import { useCity } from "@/components/portal/CityShell";
import { useSession } from "@/components/portal/SessionProvider";

// Тоглоомын хэсэг: өнөөдрийн тоглоом
export default function GamesPage() {
  const { session } = useSession();
  const { go, home } = useCity();
  if (!session) return null;
  return <GamesHub token={session.token} tab="today" onTab={(t) => { if (t === "board") go("/games/leaderboard"); }}
    onClose={() => home()} onPlay={(g) => go(`/games/${g}`)} onOpenAdmin={() => go("/organizer")} />;
}
