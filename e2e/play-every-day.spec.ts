import { EXPECTED, PLAY } from "./games";
import { GAME_NAMES, SCHEDULE, dayCard, expect, noon, openCity, openGames, test } from "./support";

// GAMES_SPEC §12 step 8: play every day in developer mode, through the real screens and the real
// server rules (server timer, 5 s minimum, scoring). "Show answer" is on in the browser here.

const dateLabel = (day: string) => `${Number(day.slice(5, 7))}-р сарын ${Number(day.slice(8))}`;

test.describe("play every game day", () => {
  for (const { day, game } of SCHEDULE) {
    test(`${day} · ${GAME_NAMES[game]}`, async ({ page, player }) => {
      test.skip(game === "lines", "Шугам холбо: next build step");
      player.setNow(noon(day));
      await player.reset(day);
      await openCity(page, player, { showAnswer: true });
      await openGames(page);

      const card = dayCard(page);
      await expect(card.getByText(`Өнөөдөр · ${dateLabel(day)}`)).toBeVisible();
      await expect(card.getByRole("heading")).toHaveText(GAME_NAMES[game]);
      await expect(card.locator("li[aria-current='date']")).toHaveAttribute("aria-label", new RegExp(dateLabel(day)));
      await card.getByRole("button", { name: "Тоглож эхлэх" }).click();

      const score = await PLAY[game](page, player, day);
      EXPECTED[game](score);

      // Back in the games section: today is played, and the server kept the score
      await page.getByRole("button", { name: "Хаах" }).last().click();
      await expect(card.getByRole("heading")).toHaveText("Өнөөдрийн тоглоом дууслаа");
      const attempt = await player.get<{ results?: { score: number } }>(game === "trivia" ? "/games/trivia/state" : "/games/mini/state");
      expect(attempt.results?.score).toBe(score);
    });
  }

  test("the DEV answer marker shows on the right trivia option", async ({ page, player }) => {
    const day = SCHEDULE[2].day;
    player.setNow(noon(day));
    await player.reset(day);
    await openCity(page, player, { showAnswer: true });
    await dayCard(page).getByRole("button", { name: "Тоглож эхлэх" }).click();
    const screen = page.locator("section[aria-labelledby='trivia-title']");
    await screen.getByRole("button", { name: "Тоглож эхлэх" }).click();
    await expect(screen.getByText("Асуулт 1/3")).toBeVisible();
    const { question } = await player.get<{ question: { devAnswerSlot: number } }>("/games/trivia/state", true);
    const options = screen.locator("button").filter({ hasText: /^[A-D]/ });
    await expect(options.nth(question.devAnswerSlot)).toHaveAttribute("data-dev-answer", "");
    await expect(screen.locator("button[data-dev-answer]")).toHaveCount(1);
  });
});

test.describe("outside the game days", () => {
  test("13 Dec: countdown, nothing to play", async ({ page, player }) => {
    player.setNow("2026-12-13T20:00:00+08:00");
    await openCity(page, player, { showAnswer: true });
    const card = dayCard(page);
    await expect(card.getByRole("heading")).toHaveText("Тоглоом удахгүй эхэлнэ");
    await expect(card.getByRole("timer")).toBeVisible();
    await expect(card.getByRole("button", { name: "Тоглож эхлэх" })).toHaveCount(0);
    expect((await player.post("/games/trivia/start")).status()).toBeGreaterThanOrEqual(400);
  });

  test("24 Dec 15:00: closed, final board, no more points", async ({ page, player }) => {
    player.setNow("2026-12-24T15:00:01+08:00");
    await openCity(page, player, { showAnswer: true });
    await openGames(page);
    const card = dayCard(page);
    await expect(card.getByRole("heading")).toHaveText("Эцсийн дүн");
    await expect(card.getByRole("button", { name: "Тоглож эхлэх" })).toHaveCount(0);
    expect((await player.post("/games/trivia/start")).status()).toBeGreaterThanOrEqual(400);
    expect((await player.post("/games/mini/start")).status()).toBeGreaterThanOrEqual(400);

    await page.getByRole("tab", { name: "Онооны самбар" }).click();
    await expect(page.locator("#board-title")).toHaveText("Эцсийн дүн");
  });
});
