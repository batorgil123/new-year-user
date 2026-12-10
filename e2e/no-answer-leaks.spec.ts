import type { Page } from "@playwright/test";
import { PLAY } from "./games";
import { GAME_NAMES, SCHEDULE, dayCard, expect, isApi, noon, openCity, test, type Game } from "./support";

// GAMES_SPEC §12 step 8: no answers or solutions in browser network responses before they're
// answered. Every game day is played with "show answer" OFF while every API response the page
// receives is recorded; each one is then checked against what the player had uncovered by then.
// The tests get the answers from their own request (never through the page).

type Seen = { url: string; body: string; json: unknown };

function record(page: Page) {
  const seen: Seen[] = [];
  const pending: Promise<void>[] = [];
  page.on("response", (res) => {
    if (!isApi(res) || res.request().method() === "OPTIONS") return;
    if (!(res.headers()["content-type"] ?? "").includes("json")) return; // images, the SSE stream
    pending.push(res.text().then(
      (body) => { seen.push({ url: res.url(), body, json: JSON.parse(body) }); },
      () => undefined,
    ));
  });
  return async () => { await Promise.all(pending); return seen; };
}

/** Keys that must never reach a browser with "show answer" off. */
const SECRET_KEYS = /"(devSolution|devAnswerSlot|solution|answerIndex|answer_index|layout|placements)"\s*:/;

type Body = Record<string, unknown> & { phase?: string };
const states = (seen: Seen[], path: string) =>
  seen.filter((s) => s.url.includes(path)).map((s) => s.json as Body);

/** Per game: what a response may show, judged only by that response's own progress. */
const CHECK: Record<Game, (seen: Seen[], answer: Record<string, unknown>) => void> = {
  trivia(seen) {
    const all = states(seen, "/games/trivia/");
    for (const s of all) {
      const q = s.question as Record<string, unknown> | undefined;
      if (!q) continue;
      // The open question: text, options and timing only, and it's not among the answered ones
      expect(Object.keys(q).sort()).toEqual(["deadline", "options", "position", "shownAt", "text"]);
      const answered = (s.answered ?? []) as { position: number }[];
      expect(answered.some((a) => a.position === q.position)).toBe(false);
    }
    expect(all.filter((s) => s.question).length, "saw open questions").toBeGreaterThanOrEqual(3);
  },

  dominoes(seen, answer) {
    const placements = answer.placements as { a: number; b: number }[];
    for (const s of states(seen, "/games/mini/")) {
      if (s.phase === "done") continue;
      const body = JSON.stringify(s);
      expect(s.submission).toBeUndefined();
      for (const p of placements) expect(body, "a domino's place before submitting").not.toContain(`"a":${p.a},"b":${p.b}`);
    }
  },

  connections(seen, answer) {
    const groups = answer.groups as { title: string }[];
    let sawDone = false;
    for (const s of states(seen, "/games/mini/")) {
      const body = JSON.stringify(s);
      const progress = s.progress as { found: { title: string }[] } | undefined;
      const found = new Set(progress?.found.map((g) => g.title));
      if (s.phase === "done") { sawDone = true; continue; }
      for (const g of groups) if (!found.has(g.title)) expect(body, `group «${g.title}» before it was found`).not.toContain(g.title);
    }
    expect(sawDone).toBe(true);
  },

  wordguess(seen, answer) {
    const word = String(answer.word);
    let shownAtEnd = false;
    for (const s of states(seen, "/games/mini/")) {
      if (s.phase === "done") shownAtEnd ||= JSON.stringify(s).includes(word);
      else expect(JSON.stringify(s), "the word before the game is over").not.toContain(word);
    }
    // The check can see the word: it is sent once the game is over
    expect(shownAtEnd).toBe(true);
  },

  memory(seen) {
    for (const s of states(seen, "/games/mini/")) {
      const p = s.progress as { faces: Record<string, string>; matched: number[]; open: number | null; last?: number[] } | undefined;
      if (!p || s.phase === "done") continue;
      const allowed = new Set([...p.matched, ...(p.open === null ? [] : [p.open]), ...(p.last ?? [])]);
      for (const i of Object.keys(p.faces)) expect(allowed.has(Number(i)), `card ${i} shown face up`).toBe(true);
      expect(Object.keys(p.faces).length).toBeLessThanOrEqual(p.matched.length + 3);
    }
  },

  spotdiff(seen, answer) {
    const spots = answer.spots as { x: number; y: number }[];
    for (const s of states(seen, "/games/mini/")) {
      const p = s.progress as { found: { x: number; y: number }[] } | undefined;
      if (!p || s.phase === "done") continue;
      const body = JSON.stringify(s);
      for (const spot of spots) {
        if (p.found.some((f) => f.x === spot.x && f.y === spot.y)) continue;
        expect(body, `difference at ${spot.x}, ${spot.y} before it was found`).not.toContain(`"x":${spot.x},"y":${spot.y}`);
      }
    }
  },
};

test.describe("no answers in browser network responses", () => {
  for (const { day, game } of SCHEDULE) {
    test(`${day} · ${GAME_NAMES[game]}`, async ({ page, player }) => {
      player.setNow(noon(day));
      await player.reset(day);
      const responses = record(page);
      await openCity(page, player, { showAnswer: false });
      await dayCard(page).getByRole("button", { name: "Тоглож эхлэх" }).click();

      await PLAY[game](page, player, day);
      // The answer the test fetched for itself once the game started (mini games)
      const answer = player.solution;
      if (game !== "trivia") expect(Object.keys(answer).length, "the test has the answer to compare with").toBeGreaterThan(0);

      const seen = await responses();
      expect(seen.length).toBeGreaterThan(5);
      for (const s of seen) expect(s.body, `${s.url} has an answer key`).not.toMatch(SECRET_KEYS);
      CHECK[game](seen, answer);
    });
  }
});
