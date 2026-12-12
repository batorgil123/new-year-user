import { expect, openCity, test } from "./support";

// Цасан гүйлт (Dec 15): the server replays every run's inputs and never trusts the distance
// the browser claims; a reload mid-run costs that run; the game pauses in the background.

const DAY = "2026-12-15";
type Run = { m: number; frames: number; crashed: boolean; rejected?: string };
type State = { phase: string; progress: { runs: Run[]; best: number; score: number }; move?: { outcome: string } | null };

test.describe("Цасан гүйлт", () => {
  test.beforeEach(async ({ player }) => {
    player.setNow(`${DAY}T13:00:00+08:00`);
    await player.reset(DAY);
  });

  test("a faked distance is rejected: the server keeps its own replay", async ({ player }) => {
    expect((await player.post("/games/mini/start")).ok()).toBe(true);
    await player.post("/games/mini/move", { move: { run: 0, begin: true } });
    // No inputs at all: the first obstacle ends the run, whatever distance is claimed
    player.setNow(`${DAY}T13:01:00+08:00`);
    const res = await player.post("/games/mini/move", { move: { run: 0, events: [], mm: 1_999_000 } });
    const s = await res.json() as State;
    expect(s.move?.outcome).toBe("mismatch");
    expect(s.progress.runs[0]).toMatchObject({ rejected: "mismatch", crashed: true });
    expect(s.progress.runs[0].m).toBeLessThan(80);
    expect(s.progress.score).toBe(Math.round(1000 * Math.sqrt(s.progress.runs[0].m / 2000)));
  });

  test("a run sent sooner than it could have been run counts 0 m", async ({ player }) => {
    await player.post("/games/mini/start");
    await player.post("/games/mini/move", { move: { run: 0, begin: true } });
    // 3,000 frames of ducking = 50 s of running, sent at once
    const res = await player.post("/games/mini/move", { move: { run: 0, events: [[0, 2]], mm: 0 } });
    const s = await res.json() as State;
    expect(["too-fast", "mismatch"]).toContain(s.move?.outcome);
    if (s.move?.outcome === "too-fast") expect(s.progress.runs[0].m).toBe(0);
  });

  test("a reload mid-run loses that run (0 m), and the game pauses in the background", async ({ page, player }) => {
    await openCity(page, player, { showAnswer: false });
    await page.goto("/games/snowrun");
    await page.getByRole("button", { name: "Ойлголоо, эхлэх" }).click();
    await expect(page.getByText("Дарж эхлүүл")).toBeVisible();
    await page.getByText("Дарж эхлүүл").click();
    const meters = page.locator("[data-m]");
    await expect.poll(async () => Number(await meters.getAttribute("data-m"))).toBeGreaterThan(3);

    // To the background: paused, the distance stops
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await expect(page.getByText("Түр зогслоо")).toBeVisible();
    const paused = Number(await meters.getAttribute("data-m"));
    await page.waitForTimeout(1_000);
    expect(Number(await meters.getAttribute("data-m"))).toBe(paused);
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, get: () => false });
    });
    await page.getByRole("button", { name: "Үргэлжлүүлэх" }).click();
    await expect.poll(async () => Number(await meters.getAttribute("data-m"))).toBeGreaterThan(paused);

    // Reload mid-run, start again: the lost run counts 0 m and this one is run 2
    await page.reload();
    await expect(page.getByText("Дарж эхлүүл")).toBeVisible();
    await page.getByText("Дарж эхлүүл").click();
    await expect(page.getByText("Өмнө эхэлсэн гүйлт дуусаагүй тул 0 м гэж тооцлоо.")).toBeVisible();
    await expect(page.getByText("Гүйлт 2/3")).toBeVisible();
    const s = await player.get<State>("/games/mini/state");
    expect(s.progress.runs).toEqual([{ m: 0, frames: 0, crashed: true, rejected: "abandoned" }]);
  });
});
