import { expect, openCity, test } from "./support";

// Step 7: the Christmas music on the sound button. Off by default and remembered; a loop at
// 30% with 1 s fades; paused in the background; turned down while a game sound plays.

type Music = { level(): number; paused(): boolean; src(): string; loop(): boolean };
const music = <T>(page: import("@playwright/test").Page, f: (m: Music) => T) =>
  page.evaluate((body) => {
    const m = (window as unknown as { __mcstnMusic: Music }).__mcstnMusic;
    return new Function("m", `return (${body})(m)`)(m);
  }, f.toString()) as Promise<T>;
const state = (page: import("@playwright/test").Page) => page.evaluate(() => document.documentElement.dataset.music ?? "");

test("the sound button plays the music: default off, fades, ducks, pauses, remembered", async ({ page, player }) => {
  await openCity(page, player, { showAnswer: false });
  const button = page.getByRole("button", { name: /зул сарын хөгжим/ });
  await expect(button).toHaveAttribute("aria-pressed", "false");
  expect(await state(page)).toBe("");
  expect(await page.evaluate(() => localStorage.getItem("mcstnSound"))).not.toBe("1");

  // On: a loop of our own file, fading up to 30% over a second
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => state(page)).toBe("playing");
  expect(await music(page, (m) => m.src())).toContain("/audio/jingle-bells-music-box.wav");
  expect(await music(page, (m) => m.loop())).toBe(true);
  expect(await music(page, (m) => m.level())).toBeLessThan(0.3);
  await expect.poll(() => music(page, (m) => m.level()), { timeout: 3_000 }).toBeCloseTo(0.3, 2);

  // A game sound: down at once, back up after
  await page.evaluate(() => window.dispatchEvent(new Event("mcstn-sfx")));
  await expect.poll(() => state(page)).toBe("ducked");
  await expect.poll(() => music(page, (m) => m.level())).toBeLessThan(0.1);
  await expect.poll(() => state(page), { timeout: 3_000 }).toBe("playing");
  await expect.poll(() => music(page, (m) => m.level()), { timeout: 3_000 }).toBeCloseTo(0.3, 2);

  // In the background: paused; back: playing
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect.poll(() => music(page, (m) => m.paused())).toBe(true);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => false });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await expect.poll(() => music(page, (m) => m.paused())).toBe(false);

  // Remembered across a reload (it starts on the first tap if the browser wants one)
  await page.reload();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => state(page)).toMatch(/playing|blocked/);
  if (await state(page) === "blocked") await page.mouse.click(5, 400);
  await expect.poll(() => state(page)).toBe("playing");
  await expect.poll(() => music(page, (m) => m.level()), { timeout: 3_000 }).toBeCloseTo(0.3, 2);

  // Off: fades down over a second, then stops
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "false");
  expect(await state(page)).toBe("off");
  await page.waitForTimeout(400);
  const mid = await music(page, (m) => m.level());
  expect(mid).toBeGreaterThan(0.02);
  expect(mid).toBeLessThan(0.3);
  await expect.poll(() => music(page, (m) => m.paused()), { timeout: 3_000 }).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem("mcstnSound"))).toBe("0");
});
