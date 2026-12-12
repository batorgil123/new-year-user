import { dayCard, expect, noon, openCity, openGames, test } from "./support";

// The 11 game days as a small snowy pixel board: 14 → 16, 17 ← 19, 20 → 22, 23 ← 24 (the
// finale), no scrolling; played / missed / today / locked; points under each played day,
// Santa on today; a tap tells what a day holds.

test.describe("the game road", () => {
  test("states, one screen, taps per state, reduced motion", async ({ page, player }) => {
    for (const day of ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17"]) {
      player.setNow(noon(day));
      await player.reset(day);
    }
    // Play Dec 15 (three runs that end at the first obstacle); 14 and 16 stay missed
    player.setNow("2026-12-15T13:00:00+08:00");
    await player.post("/games/mini/start");
    player.setNow("2026-12-15T13:00:20+08:00");
    for (let run = 0; run < 3; run++) {
      await player.post("/games/mini/move", { move: { run, begin: true } });
      await player.post("/games/mini/move", { move: { run, events: [], mm: 0 } });
    }

    player.setNow(noon("2026-12-17"));
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openCity(page, player, { showAnswer: false });
    await openGames(page);
    const road = dayCard(page).getByRole("list", { name: /Тоглоомын зам/ });
    const node = (d: number) => road.locator("li").nth(d - 14);
    await expect(road.locator("li")).toHaveCount(11);
    await expect(node(14)).toHaveAttribute("data-status", "missed");
    await expect(node(15)).toHaveAttribute("data-status", "played");
    await expect(node(16)).toHaveAttribute("data-status", "missed");
    await expect(node(17)).toHaveAttribute("data-status", "today");
    await expect(node(17)).toHaveAttribute("aria-current", "date");
    for (let d = 18; d <= 24; d++) await expect(node(d)).toHaveAttribute("data-status", "locked");
    await expect(node(24)).toHaveAttribute("data-final", "");

    // Rows of three: Dec 14 top left, the finale on the bottom row; small, no scroller
    const y = async (d: number) => (await node(d).locator("button").boundingBox())!.y;
    expect(Math.abs((await y(14)) - (await y(16)))).toBeLessThan(2);
    expect(await y(14)).toBeLessThan(await y(17));
    expect(await y(17)).toBeLessThan(await y(20));
    expect(await y(20)).toBeLessThan(await y(24));
    // Points under the played day, a dash under a missed one, Santa on today
    await expect(node(15)).toContainText(/★\s?\d/);
    await expect(node(14)).toContainText("–");
    await expect(node(17).locator("svg")).toHaveCount(1);
    const board = road.locator("xpath=..");
    expect(await board.evaluate((el) => el.scrollHeight <= el.clientHeight + 1 && getComputedStyle(el).overflowY !== "auto")).toBe(true);
    const box = (await board.boundingBox())!;
    expect(box.height).toBeLessThan(400);
    for (let d = 14; d <= 24; d++) {
      const b = (await node(d).locator("button").boundingBox())!;
      expect(b.width).toBeGreaterThanOrEqual(44);
      // inside the board, and no two days overlap
      expect(b.x).toBeGreaterThanOrEqual(box.x);
      expect(b.x + b.width).toBeLessThanOrEqual(box.x + box.width);
      expect(b.y + b.height).toBeLessThanOrEqual(box.y + box.height);
      if (d > 14) {
        const a = (await node(d - 1).locator("button").boundingBox())!;
        expect(Math.hypot(a.x + a.width / 2 - b.x - b.width / 2, a.y + a.height / 2 - b.y - b.height / 2)).toBeGreaterThan((a.width + b.width) / 2);
      }
    }

    // Reduced motion: today's ring doesn't pulse
    expect(await node(17).locator("button").evaluate((b) => getComputedStyle(b, "::after").animationName)).toBe("none");

    // Taps: a locked day says when it opens, a missed one says so, today opens its game
    const panel = dayCard(page).locator("[aria-live='polite']").last();
    await node(21).locator("button").click();
    await expect(panel).toContainText("12-р сарын 21");
    await expect(panel).toContainText("Завь ба бодлого");
    await expect(panel).toContainText("12:00-д нээгдэнэ");
    await node(16).locator("button").click();
    await expect(panel).toContainText("тоглоогүй");
    await node(15).locator("button").click();
    await expect(panel).toContainText("Тоглосон");
    await expect(dayCard(page).getByRole("button", { name: "Тоглож эхлэх" })).toHaveCount(1);
    await node(17).locator("button").click();
    await expect(page.getByText("Хэрхэн тоглох вэ?")).toBeVisible();
    await expect(page).toHaveURL(/\/games\/unblock/);
  });
});
