import type { GameType } from "@/lib/games";
import GamePlay from "./GamePlay";

const gameTypes: GameType[] = ["trivia", "dominoes", "connections", "wordguess", "memory", "spotdiff"];

// `/games/trivia`, `/games/memory` г.м.: зөвхөн эдгээр 6 тоглоом, бусад нь 404
export const dynamicParams = false;
export function generateStaticParams() {
  return gameTypes.map((game) => ({ game }));
}

export default async function GamePage({ params }: { params: Promise<{ game: string }> }) {
  const { game } = await params;
  return <GamePlay game={game as GameType} />;
}
