"use client";

import MiniGame from "@/components/games/MiniGame";
import TriviaGame from "@/components/games/TriviaGame";
import { useCity } from "@/components/portal/CityShell";
import { useSession } from "@/components/portal/SessionProvider";
import type { GameType } from "@/lib/games";

export default function GamePlay({ game }: { game: GameType }) {
  const { session } = useSession();
  const { go } = useCity();
  if (!session) return null;
  const props = { token: session.token, onClose: () => go("/games"), onOpenBoard: () => go("/games/leaderboard") };
  return game === "trivia" ? <TriviaGame {...props} /> : <MiniGame {...props} />;
}
