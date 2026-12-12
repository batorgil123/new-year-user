import { test as base, expect, type APIRequestContext, type Page, type Response } from "@playwright/test";

// Shared helpers for the games e2e tests. Developer mode only: the backend's /games/dev/*
// endpoints answer 404 unless DEV_MODE=true and NODE_ENV=development.

export const API = process.env.E2E_API_URL ?? "http://localhost:4000/api";
/** Which testN@dev.local accounts the workers use; set E2E_TESTERS=2,3,4,5 to keep test1 free for manual play */
const TESTERS = (process.env.E2E_TESTERS ?? "1,2,3,4").split(",").map((s) => s.trim()).filter(Boolean);

export const SCHEDULE = [
  { day: "2026-12-14", game: "trivia" },
  { day: "2026-12-15", game: "dominoes" },
  { day: "2026-12-16", game: "trivia" },
  { day: "2026-12-17", game: "unblock" },
  { day: "2026-12-18", game: "trivia" },
  { day: "2026-12-19", game: "wordguess" },
  { day: "2026-12-20", game: "trivia" },
  { day: "2026-12-21", game: "boat" },
  { day: "2026-12-22", game: "trivia" },
  { day: "2026-12-23", game: "connections" },
  { day: "2026-12-24", game: "trivia" },
] as const;
export type Game = (typeof SCHEDULE)[number]["game"];

export const GAME_NAMES: Record<Game, string> = {
  trivia: "Өнөөдрийн асуулт",
  dominoes: "Цасан домино",
  connections: "Холбоос",
  wordguess: "Үг таах",
  unblock: "Машиныг гарга",
  boat: "Завиар уралдаан",
};

/** Noon in Ulaanbaatar on a game day (well inside the day, before the 15:00 close on the 24th). */
export const noon = (day: string) => `${day}T12:00:00+08:00`;

export type Session = { token: string; expiresAt: number; user: { id: string; name: string; email: string } };

export class Player {
  constructor(
    readonly request: APIRequestContext,
    readonly session: Session,
    /** Clock the server sees for this player's requests (dev override) */
    public now: string,
  ) {}

  get token() { return this.session.token; }

  /** The current game's answer, as the test fetched it (outside the browser) */
  solution: Record<string, unknown> = {};

  /** Current dev time: the override keeps ticking from when it was set, like the DEV panel. */
  private setAt = Date.now();
  clock() { return new Date(Date.parse(this.now) + (Date.now() - this.setAt)).toISOString(); }
  setNow(iso: string) { this.now = iso; this.setAt = Date.now(); }

  headers(showAnswer = false): Record<string, string> {
    return {
      Authorization: `Bearer ${this.token}`,
      "x-dev-now": this.clock(),
      ...(showAnswer ? { "x-dev-show-answer": "1" } : {}),
    };
  }

  async get<T>(path: string, showAnswer = false): Promise<T> {
    const res = await this.request.get(`${API}${path}`, { headers: this.headers(showAnswer) });
    expect(res.status(), `${path}: ${await res.text()}`).toBeLessThan(300);
    return (await res.json()) as T;
  }

  async post(path: string, data: unknown = {}, showAnswer = false) {
    return this.request.post(`${API}${path}`, { headers: this.headers(showAnswer), data });
  }

  /** Deletes this player's attempt for the day so it can be played again. */
  async reset(day: string) {
    const res = await this.post("/games/dev/reset", { day });
    expect(res.ok(), await res.text()).toBe(true);
  }
}

export async function devLogin(request: APIRequestContext, email: string): Promise<Session> {
  const res = await request.post(`${API}/games/dev/login`, { data: { email } });
  expect(res.ok(), `dev login ${email}: ${res.status()} (is the backend in DEV_MODE and seed:dev done?)`).toBe(true);
  return (await res.json()) as Session;
}

/**
 * Opens the city as a signed-in test player, with the DEV clock set and the splash skipped.
 * The clock is set once per tab, so a reload keeps it ticking like the real DEV panel does.
 */
export async function openCity(page: Page, player: Player, opts: { showAnswer: boolean }) {
  await page.addInitScript(
    ({ session, now, showAnswer }) => {
      localStorage.setItem("newYearSession", JSON.stringify(session));
      sessionStorage.setItem("mcstnSplashSeen", "1");
      if (!sessionStorage.getItem("mcstnDevNow")) {
        sessionStorage.setItem("mcstnDevNow", JSON.stringify({ iso: now, setAt: Date.now() }));
      }
      if (showAnswer) sessionStorage.setItem("mcstnDevAnswer", "1");
      else sessionStorage.removeItem("mcstnDevAnswer");
    },
    { session: player.session, now: player.clock(), showAnswer: opts.showAnswer },
  );
  await page.goto("/");
  await expect(page.getByRole("navigation", { name: "Баярын хот" })).toBeVisible();
}

/** The game card (home sheet, or the games section once open), after it loaded the day. */
export const dayCard = (page: Page) => page.locator("section[aria-label='Өдрийн тоглоом']");

/** Opens the games section (Тоглоом) from the tab bar, on one of its two tabs. */
export async function openGames(page: Page, tab: "Өнөөдрийн тоглоом" | "Онооны самбар" = "Өнөөдрийн тоглоом") {
  await page.getByRole("navigation").getByRole("button", { name: "Тоглоом" }).click();
  await page.getByRole("button", { name: "Тоглоом нээх" }).click();
  await page.getByRole("tab", { name: tab }).click();
  await expect(page.getByRole("tab", { name: tab })).toHaveAttribute("aria-selected", "true");
}

export const isApi = (r: Response) => r.url().startsWith(API);

type Fixtures = { player: Player };

/** Each parallel worker plays as its own test account, so tests never share attempts. */
export const test = base.extend<Fixtures>({
  player: async ({ request }, provide, testInfo) => {
    const email = `test${TESTERS[testInfo.parallelIndex % TESTERS.length]}@dev.local`;
    const session = await devLogin(request, email);
    await provide(new Player(request, session, noon(SCHEDULE[0].day)));
  },
});

export { expect };
