import { expect, openCity, test } from "./support";

// Цасан хүн цохих (Dec 19): the server replays the taps and never trusts the browser's score;
// one round a day, so a reload mid-round loses it; the round pauses in the background.

const DAY = "2026-12-19";
type Round = { earned: number; rejected?: string };
type State = { phase: string; progress: { begun: boolean; round: Round | null; score: number; max: number }; move?: { outcome: string } | null };

test.describe("Цасан хүн цохих", () => {
  test.beforeEach(async ({ player }) => {
    player.setNow(`${DAY}T13:00:00+08:00`);
    await player.reset(DAY);
  });

  test("a faked score is rejected: the server counts the taps", async ({ player }) => {
    expect((await player.post("/games/mini/start")).ok()).toBe(true);
    player.setNow(`${DAY}T13:00:04+08:00`);
    await player.post("/games/mini/move", { move: { begin: true } });
    player.setNow(`${DAY}T13:00:40+08:00`);
    const s = await (await player.post("/games/mini/move", { move: { taps: [], earned: 50 } })).json() as State;
    expect(s.move?.outcome).toBe("mismatch");
    expect(s.phase).toBe("done");
    expect(s.progress.round).toMatchObject({ earned: 0, rejected: "mismatch" });
    expect(s.progress.score).toBe(0);
  });

  test("a round sent before 30 s have passed counts 0", async ({ player }) => {
    await player.post("/games/mini/start");
    player.setNow(`${DAY}T13:00:06+08:00`);
    await player.post("/games/mini/move", { move: { begin: true } });
    player.setNow(`${DAY}T13:00:16+08:00`);
    const s = await (await player.post("/games/mini/move", { move: { taps: [[1000, 0]], earned: 0 } })).json() as State;
    expect(s.move?.outcome).toBe("too-fast");
    expect(s.progress.score).toBe(0);
  });

  test("the how-to, ≥96px mounds, pause in the background, and a reload loses the round", async ({ page, player }) => {
    await openCity(page, player, { showAnswer: false });
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto("/games/whack");
    for (const line of [
      "Цасан хүн гарч ирмэгц дарж цохино. 30 секунд.",
      "Алтан цасан хүн +3 оноо.",
      "Бэлгийн хайрцгийг бүү цохь, −2 оноо.",
      "Хоосон цасыг дарвал түр гацна. Зөвхөн цасан хүнийг онилоорой.",
    ]) await expect(page.locator("li", { hasText: line })).toBeVisible();
    await page.getByRole("button", { name: "Ойлголоо, эхлэх" }).click();

    const mounds = page.locator("[data-hole]");
    await expect(mounds).toHaveCount(9);
    for (let i = 0; i < 9; i++) {
      const box = (await mounds.nth(i).boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(96);
      expect(box.height).toBeGreaterThanOrEqual(96);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);

    await page.getByRole("button", { name: "Эхлэх", exact: true }).click();
    const chip = page.getByText(/^\d+с$/);
    await expect(chip).toHaveText("28с", { timeout: 8_000 });
    // To the background: paused, the clock stops
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await expect(page.getByText("Түр зогслоо")).toBeVisible();
    const left = await chip.innerText();
    await page.waitForTimeout(1_500);
    await expect(chip).toHaveText(left);
    await page.evaluate(() => Object.defineProperty(document, "hidden", { configurable: true, get: () => false }));
    await page.getByRole("button", { name: "Үргэлжлүүлэх" }).click();
    await expect(chip).not.toHaveText(left, { timeout: 3_000 });

    // Reload mid-round: the round is lost (0), there is no second one
    await page.reload();
    await expect(page.getByText(/Өмнө эхэлсэн тоглолт дуусаагүй/)).toBeVisible();
    await page.getByRole("button", { name: "Дүнгээ харах" }).click();
    await expect(page.locator("[data-results]")).toBeVisible();
    const s = await player.get<State>("/games/mini/state");
    expect(s.phase).toBe("done");
    expect(s.progress.round).toMatchObject({ earned: 0, rejected: "abandoned" });
  });
});
