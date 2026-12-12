// Games API client. The server decides the game day; the browser only displays it.
import type { Pop, Tally } from "@/components/games/whack/rules";
import { ApiError, apiGet, apiPost, API_URL } from "@/lib/api";

export type GameType = "trivia" | "snowrun" | "connections" | "whack" | "unblock" | "boat";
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
  /** Today's playing hours: 12:00 until midnight (24 Dec until 15:00); null without a game */
  hours: { opensAt: string; closesAt: string; open: boolean } | null;
  /** points: what a played day scored (from the server) */
  calendar: { day: string; game: GameType; status: CalendarStatus; points?: number }[];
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

/** The overridden clock keeps ticking from the moment it was set, so game timers work. */
export function getDevNow(): string | null {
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
  try { return sessionStorage.getItem(devAnswerKey) === "1"; } catch { return false; }
}

export function setDevAnswer(on: boolean) {
  try { if (on) sessionStorage.setItem(devAnswerKey, "1"); else sessionStorage.removeItem(devAnswerKey); } catch { /* closed */ }
  refreshGames();
}

/** DEV: see the agenda and table screens before their reveal date (the server checks DEV_MODE). */
export function getDevReveal(): boolean {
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
/** Цасан гүйлт: the day's course (obstacle start, mm) from the server's seed */
export type SnowRunObstacle = { x: number; kind: "gift" | "snowman" | "tree" | "ice" | "droneHigh" | "droneLow" };
export type SnowRunData = { course: SnowRunObstacle[]; finishMm: number; dayMm: number };
/** One run as the server counted it (m from its replay of the inputs) */
export type SnowRunRun = { m: number; frames: number; crashed: boolean; rejected?: "mismatch" | "too-fast" | "abandoned" };
export type SnowRunProgress = { runs: SnowRunRun[]; best: number; score: number; left: number };
export type ConnectionsGroup = { title: string; words: string[]; level: number };
export type ConnectionsData = { words: string[] };
/** found: groups solved so far; missed: the rest, only once the game is over */
export type ConnectionsProgress = { found: ConnectionsGroup[]; missed: ConnectionsGroup[]; mistakes: number; maxMistakes: number };

/** word: only once the game is over */
/** Цасан хүн цохих: the day's pop-ups from the server's seed (rules.ts plays them) */
export type WhackData = { pops: Pop[]; roundMs: number; max: number };
/** The round as the server counted it from the recorded taps */
export type WhackRound = Tally & { rejected?: "mismatch" | "too-fast" | "abandoned" };
export type WhackProgress = { begun: boolean; round: WhackRound | null; score: number; max: number };
/** row, col: top-left cell. h slides left/right, v slides up/down. Vehicle 0 is the red car. */
export type UnblockVehicle = { row: number; col: number; len: 2 | 3; dir: "h" | "v" };
export type UnblockPuzzle = { size: number; exitRow: number; vehicles: UnblockVehicle[]; shortest: number };
/** Vehicle v slides so its top-left end lands on `to` (a column if h, a row if v) */
export type UnblockMove = { v: number; to: number };
/** The boat race's world, from the server so both sides run the same race */
export type BoatPhysics = {
  boatZ: number; firstQuestionZ: number; answerZ: number; nextQuestionZ: number;
  baseSpeed: number; speedStep: number; countdownMs: number; laneCentres: number[];
};
export type BoatData = { questions: number; physics: BoatPhysics };
export type BoatQuestion = { q: string; answers: string[] };
/** correctLane: only for a gate already missed */
export type BoatGateResult = { lane: number | null; correct: boolean; points: number; correctLane?: number };
export type BoatProgress = { revealed: number; questions: BoatQuestion[]; gates: BoatGateResult[]; score: number; done: boolean };
/** What the browser sends at each gate */
export type BoatMove =
  | { gate: "q"; i: number }
  | { gate: "a"; i: number; lane: number; offset: number }
  | { gate: "skip"; i: number };
/** connections: correct / wrong; word guess: solved / miss; boat: revealed / skipped / early; snow run: ok / mismatch / too-fast / abandoned */
export type MoveOutcome = "correct" | "wrong" | "solved" | "miss" | "repeat" | "invalid" | "revealed" | "skipped" | "early"
  | "ok" | "mismatch" | "too-fast" | "abandoned";
export type MiniState = {
  phase: "off" | "intro" | "playing" | "done";
  day: string;
  game: GameType | null;
  /** Sample content: labelled in developer mode */
  sample?: boolean;
  /** intro: false until the day's content is loaded */
  ready?: boolean;
  /** The day's game decides which */
  data?: SnowRunData | UnblockPuzzle | ConnectionsData | WhackData | BoatData;
  progress?: ConnectionsProgress | WhackProgress | BoatProgress | SnowRunProgress;
  startedAt?: string;
  devSolution?: {
    path?: UnblockMove[]; groups?: ConnectionsGroup[]; word?: string; lanes?: number[];
  };
  /** One-shot games: what was sent (unblock: moves) */
  submission?: UnblockMove[];
  results?: { score: number; bonus: number; solved: boolean; durationMs: number | null; rankBefore: number | null; rankAfter: number | null; expired: boolean };
  /** Only after a submit */
  check?: { ok: boolean; reason?: string; failing?: number[] } | null;
  /** Only after a move */
  move?: { outcome: MoveOutcome; waitMs?: number } | null;
  serverNow: string;
};
export const miniState = (token: string) => gamesFetch<MiniState>("/games/mini/state", token);
export const miniStart = (token: string) => gamesFetch<MiniState>("/games/mini/start", token, "POST");
export const miniSubmit = (token: string, solution: unknown) =>
  gamesFetch<MiniState>("/games/mini/submit", token, "POST", { solution });
export const miniMove = (token: string, move: unknown) =>
  gamesFetch<MiniState>("/games/mini/move", token, "POST", { move });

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

export const devUsers = (token: string) => apiGet<{ id: string; name: string; email: string }[]>("/games/dev/users", token);
export const devSchedule = (token: string) => apiGet<{ day: string; game: GameType }[]>("/games/dev/schedule", token);
export const devLogin = (token: string, email: string) => apiPost<unknown>("/games/dev/login", { email }, token);
export const devFill = (token: string) => gamesFetch<{ players: number; upTo: string }>("/games/dev/fill", token, "POST");
export const devClear = (token: string) => gamesFetch<{ removed: number }>("/games/dev/clear", token, "POST");
export const devReset = (token: string, day: string) =>
  apiPost<{ day: string; reset: boolean }>("/games/dev/reset", { day }, token);
/** Deletes the test accounts' attempts for days after today (the DEV clock's today) */
export const devCleanFuture = (token: string) =>
  gamesFetch<{ after: string; removed: number }>("/games/dev/clean-future", token, "POST");
