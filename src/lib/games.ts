// Games API client. The server decides the game day; the browser only displays it.
import { ApiError, apiGet, apiPost, API_URL } from "@/lib/api";

export type GameType = "trivia" | "dominoes" | "connections" | "wordguess" | "memory" | "spotdiff";
export type CalendarStatus = "played" | "missed" | "today" | "locked";
export type MyStanding = {
  rank: number | null;
  points: number;
  organizer: boolean;
  /** Test or disqualified accounts are not on the public board */
  hidden: boolean;
  /** Points still needed to reach a prize place */
  toPrize: number | null;
};
export type GameDay = {
  now: string;
  day: string;
  time: string;
  state: "before" | "active" | "closed";
  game: GameType | null;
  startsAt: string;
  closesAt: string;
  calendar: { day: string; game: GameType; status: CalendarStatus }[];
  loginPoints: boolean;
  /** Today's attempt: started means the player can resume */
  todayAttempt: "none" | "started" | "finished" | "expired";
  me: MyStanding;
  devMode: boolean;
};
export type BoardRow = {
  rank: number | null;
  name: string;
  department: string | null;
  points: number;
  prize: number | null;
  organizer: boolean;
  me?: boolean;
};
export type Board = {
  final: boolean;
  prizes: { from: number; to: number; amount: number }[];
  rows: BoardRow[];
  me: MyStanding;
};

// ---- Developer mode clock override (this browser tab only) ----
const devNowKey = "mcstnDevNow";
const devAnswerKey = "mcstnDevAnswer";
const devRevealKey = "mcstnDevReveal";
/** Fired when games data may have changed (DEV changes, a finished game) */
export const devChangeEvent = "mcstn-dev-change";
export const refreshGames = () => window.dispatchEvent(new Event(devChangeEvent));
export const devAllowed = process.env.NODE_ENV !== "production";

/** The overridden clock keeps ticking from the moment it was set, so game timers work. */
export function getDevNow(): string | null {
  if (!devAllowed) return null;
  try {
    const raw = sessionStorage.getItem(devNowKey);
    if (!raw) return null;
    const { iso, setAt } = JSON.parse(raw) as { iso: string; setAt: number };
    return new Date(Date.parse(iso) + (Date.now() - setAt)).toISOString();
  } catch { return null; }
}

export function setDevNow(iso: string | null) {
  try {
    if (iso) sessionStorage.setItem(devNowKey, JSON.stringify({ iso, setAt: Date.now() }));
    else sessionStorage.removeItem(devNowKey);
  } catch { /* sessionStorage closed */ }
  refreshGames();
}

export function getDevAnswer(): boolean {
  if (!devAllowed) return false;
  try { return sessionStorage.getItem(devAnswerKey) === "1"; } catch { return false; }
}

export function setDevAnswer(on: boolean) {
  try { if (on) sessionStorage.setItem(devAnswerKey, "1"); else sessionStorage.removeItem(devAnswerKey); } catch { /* closed */ }
  refreshGames();
}

/** DEV: see the agenda and table screens before their reveal date (the server checks DEV_MODE). */
export function getDevReveal(): boolean {
  if (!devAllowed) return false;
  try { return sessionStorage.getItem(devRevealKey) === "1"; } catch { return false; }
}

export function setDevReveal(on: boolean) {
  try { if (on) sessionStorage.setItem(devRevealKey, "1"); else sessionStorage.removeItem(devRevealKey); } catch { /* closed */ }
  refreshGames();
}

/** The DEV clock if one is set, else the real time (for countdowns shown in the browser). */
export const nowMs = () => Date.parse(getDevNow() ?? "") || Date.now();

function devHeaders(token?: string): Record<string, string> {
  const now = getDevNow();
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(now ? { "x-dev-now": now } : {}),
    ...(getDevAnswer() ? { "x-dev-show-answer": "1" } : {}),
    ...(getDevReveal() ? { "x-dev-preview-reveal": "1" } : {}),
  };
}

async function gamesFetch<T>(path: string, token: string, method = "GET", body?: unknown): Promise<T> {
  const headers = devHeaders(token);
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(`${API_URL}${path}`, {
    method, headers, cache: "no-store", body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    let message: string | undefined;
    try { message = ((await res.json()) as { message?: string }).message; } catch { /* not JSON */ }
    throw new ApiError(res.status, message);
  }
  return res.json() as Promise<T>;
}

/** Opening the home screen: gives today's login points once and returns the game day. */
export const checkin = (token: string) => gamesFetch<GameDay>("/games/checkin", token, "POST");
export const fetchBoard = (token: string) => gamesFetch<Board>("/games/leaderboard", token);
export const boardStreamUrl = `${API_URL}/games/leaderboard/stream`;

// ---- Trivia ("Өнөөдрийн асуулт") ----
export type TriviaAnswered = {
  position: number;
  correct: boolean;
  timedOut: boolean;
  chosenSlot: number | null;
  correctSlot: number | null;
  points: number;
  text: string;
  options: string[];
};
export type TriviaState = {
  phase: "off" | "intro" | "question" | "answered" | "done";
  /** off only: the next trivia day, or null once they are over */
  nextDay?: string | null;
  day: string;
  total: number;
  sample: boolean;
  /** intro only: today's questions are loaded */
  ready?: boolean;
  score?: number;
  answered?: TriviaAnswered[];
  question?: {
    position: number;
    text: string;
    options: string[];
    shownAt: string;
    deadline: string;
    devAnswerSlot?: number;
  };
  results?: { correct: number; score: number; rankBefore: number | null; rankAfter: number | null; expired: boolean };
  serverNow: string;
};
// ---- Mini games (§8) ----
export type DominoRule =
  | { kind: "sum"; n: number }
  | { kind: "equal" }
  | { kind: "different" }
  | { kind: "more"; n: number }
  | { kind: "less"; n: number };
export type DominoPuzzle = {
  rows: number;
  cols: number;
  /** [row, col] */
  cells: [number, number][];
  regions: { cells: number[]; rule: DominoRule }[];
  dominoes: [number, number][];
};
/** dominoes[domino][0] sits on cell a, [1] on cell b */
export type DominoPlacement = { domino: number; a: number; b: number };
export type ConnectionsGroup = { title: string; words: string[]; level: number };
export type ConnectionsData = { words: string[] };
/** found: groups solved so far; missed: the rest, only once the game is over */
export type ConnectionsProgress = { found: ConnectionsGroup[]; missed: ConnectionsGroup[]; mistakes: number; maxMistakes: number };
export type WordGuessData = { length: number; hint: string };
export type LetterMark = "correct" | "present" | "absent";
/** word: only once the game is over */
export type WordGuessProgress = { guesses: string[]; marks: LetterMark[][]; maxGuesses: number; word?: string };
export type MemoryData = { rows: number; cols: number };
/** faces: only matched cards, the open card and the pair just missed (all of them once done) */
export type MemoryProgress = {
  faces: Record<number, string>; matched: number[]; open: number | null;
  last: [number, number] | null; moves: number; pairs: number;
};
export type SpotDiffData = { w: number; h: number; total: number };
/** Centre and radius as fractions of the picture width (y: of its height) */
export type SpotCircle = { x: number; y: number; r: number };
/** found: circles so far; missed: the rest, only once the game is over; lockMs: lock time left */
export type SpotDiffProgress = { found: SpotCircle[]; missed?: SpotCircle[]; total: number; misses: number; lockMs: number };
/** connections: correct / wrong; word guess: solved / miss; memory: open / match / miss;
 *  spot the difference: found / miss / lock (3rd wrong tap) / locked / giveup */
export type MoveOutcome = "correct" | "wrong" | "solved" | "miss" | "open" | "match" | "repeat" | "invalid"
  | "found" | "lock" | "locked" | "giveup";
export type MiniState = {
  phase: "off" | "intro" | "playing" | "done";
  day: string;
  game: GameType | null;
  /** Sample content: labelled in developer mode */
  sample?: boolean;
  /** intro: false until the day's content is loaded */
  ready?: boolean;
  /** The day's game decides which: DominoPuzzle, ConnectionsData, WordGuessData, MemoryData or SpotDiffData */
  data?: DominoPuzzle | ConnectionsData | WordGuessData | MemoryData | SpotDiffData;
  progress?: ConnectionsProgress | WordGuessProgress | MemoryProgress | SpotDiffProgress;
  startedAt?: string;
  devSolution?: {
    placements?: DominoPlacement[]; groups?: ConnectionsGroup[]; word?: string; layout?: string[];
    spots?: (SpotCircle & { id: string })[];
  };
  submission?: DominoPlacement[];
  results?: { score: number; bonus: number; solved: boolean; durationMs: number | null; rankBefore: number | null; rankAfter: number | null; expired: boolean };
  /** Only after a submit */
  check?: { ok: boolean; reason?: string; failing?: number[] } | null;
  /** Only after a move */
  move?: { outcome: MoveOutcome } | null;
  serverNow: string;
};
export const miniState = (token: string) => gamesFetch<MiniState>("/games/mini/state", token);
export const miniStart = (token: string) => gamesFetch<MiniState>("/games/mini/start", token, "POST");
export const miniSubmit = (token: string, solution: unknown) =>
  gamesFetch<MiniState>("/games/mini/submit", token, "POST", { solution });
export const miniMove = (token: string, move: unknown) =>
  gamesFetch<MiniState>("/games/mini/move", token, "POST", { move });

/** Spot the difference picture (a: upper, b: lower) as an object URL; served only after start. */
export async function miniImage(token: string, which: "a" | "b"): Promise<string> {
  const res = await fetch(`${API_URL}/games/mini/image/${which}`, { headers: devHeaders(token) });
  if (!res.ok) throw new ApiError(res.status);
  return URL.createObjectURL(await res.blob());
}

/* ===== Organiser admin (§12 step 7): the server allows these to organisers only ===== */

export type AdminPlayer = {
  id: string; name: string; email: string; department: string | null;
  organizer: boolean; test: boolean; disqualified: boolean;
  /** Public place; null when hidden, an organiser, or no points yet */
  rank: number | null; prize: number | null;
  points: number; durationMs: number; played: number;
};
export type AdminAttempt = {
  day: string; game: GameType; status: "started" | "finished" | "expired";
  score: number; durationMs: number | null; startedAt: string; finishedAt: string | null;
  solved: boolean | null; moves: number | null;
  /** Trivia only: each answer and how long it took */
  answers?: { position: number; correct: boolean; points: number; ms: number | null }[];
};
export type ModerationEntry = { action: "disqualify" | "reinstate"; reason: string; byId: string; byName: string; at: string };
export type AdminPlayerDetail = {
  player: AdminPlayer; attempts: AdminAttempt[]; loginDays: string[]; moderation: ModerationEntry[];
};
export type AdminWinners = { final: boolean; total: number; rows: { rank: number; name: string; email: string; prize: number }[] };

export const adminPlayers = (token: string) => gamesFetch<AdminPlayer[]>("/games/admin/players", token);
export const adminPlayer = (token: string, id: string) =>
  gamesFetch<AdminPlayerDetail>(`/games/admin/players/${encodeURIComponent(id)}`, token);
export const adminDisqualify = (token: string, id: string, disqualified: boolean, reason: string) =>
  gamesFetch<AdminPlayerDetail>(`/games/admin/players/${encodeURIComponent(id)}/disqualify`, token, "POST", { disqualified, reason });
export const adminWinners = (token: string) => gamesFetch<AdminWinners>("/games/admin/winners", token);

/** Saves the winners CSV (rank, name, email, prize) through the browser's download. */
export async function downloadWinnersCsv(token: string) {
  const res = await fetch(`${API_URL}/games/admin/winners.csv`, { headers: devHeaders(token), cache: "no-store" });
  if (!res.ok) throw new ApiError(res.status);
  const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "winners.csv";
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const triviaState = (token: string) => gamesFetch<TriviaState>("/games/trivia/state", token);
export const triviaStart = (token: string) => gamesFetch<TriviaState>("/games/trivia/start", token, "POST");
export const triviaNext = (token: string) => gamesFetch<TriviaState>("/games/trivia/next", token, "POST");
export const triviaAnswer = (token: string, position: number, slot: number) =>
  gamesFetch<TriviaState>("/games/trivia/answer", token, "POST", { position, slot });

const grouped = new Intl.NumberFormat("en-US");
/** 1,240 */
export const formatNumber = (n: number) => grouped.format(n);

// ---- Agenda and table: locked until their reveal date (server: config/reveals.ts) ----
export type RevealId = "agenda" | "table";
export type AgendaContent = {
  sample: boolean;
  program: { time: string; title: string }[];
  games: { icon: string; title: string; text: string }[];
};
/** Баг гэж байхгүй: нэг ширээнд суусан хүмүүс нэг групп */
export type TableContent = { sample: boolean; table: number | null; members: string[]; gameTime: string };
export type Reveal<C> = { id: RevealId; revealAt: string } & ({ open: false } | { open: true; content: C });
export const fetchReveal = <C>(token: string, id: RevealId) => gamesFetch<Reveal<C>>(`/winter/reveal/${id}`, token);

export const devUsers = () => apiGet<{ id: string; name: string; email: string }[]>("/games/dev/users");
export const devLogin = (email: string) => apiPost<unknown>("/games/dev/login", { email });
export const devFill = () => gamesFetch<{ players: number; upTo: string }>("/games/dev/fill", "", "POST");
export const devClear = () => gamesFetch<{ removed: number }>("/games/dev/clear", "", "POST");
export const devReset = (token: string, day: string) =>
  apiPost<{ day: string; reset: boolean }>("/games/dev/reset", { day }, token);
