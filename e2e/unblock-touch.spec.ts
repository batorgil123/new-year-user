import type { CDPSession, Page } from "@playwright/test";
import { expect, openCity, test } from "./support";

// Unblock on a touch phone (390×844, touch emulation): real touch events through CDP, and the
// car's position read every animation frame. The car follows the thumb 1:1 with no CSS
// transition, snaps onto a cell in ~120 ms after letting go, stops dead when grabbed again
// mid-snap, and a move is never taken back.

test.use({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } });

const DAY = "2026-12-17";
const BOARD = "[role=group][aria-label='Зогсоол']";

type Car = { v: number; h: boolean; lo: number; hi: number; x: number; y: number; cell: number; at: number };

/** Every car with its free room (cells) each way and where to put a thumb on it */
async function cars(page: Page): Promise<Car[]> {
  return page.evaluate((BOARD) => {
    const b = document.querySelector(BOARD)!.getBoundingClientRect();
    const cell = b.width / 6;
    const list = [...document.querySelectorAll<HTMLElement>(`${BOARD} button[data-v]`)].map((el) => {
      const r = el.getBoundingClientRect();
      const h = r.width > r.height;
      return { v: Number(el.dataset.v), h, col: Math.round((r.x - b.x) / cell), row: Math.round((r.y - b.y) / cell),
        len: Math.round(Math.max(r.width, r.height) / cell), x: r.x + cell / 2, y: r.y + cell / 2 };
    });
    const taken = new Set<string>();
    for (const c of list) for (let k = 0; k < c.len; k++) taken.add(c.h ? `${c.row},${c.col + k}` : `${c.row + k},${c.col}`);
    return list.map((c) => {
      const free = (a: number) => a >= 0 && a < 6 && !taken.has(c.h ? `${c.row},${a}` : `${a},${c.col}`);
      const at = c.h ? c.col : c.row;
      let lo = 0; while (free(at - lo - 1)) lo++;
      let hi = 0; while (free(at + c.len + hi)) hi++;
      return { v: c.v, h: c.h, lo, hi, x: c.x, y: c.y, cell, at };
    });
  }, BOARD);
}

/** Records car v's position along its axis every frame until stop() */
async function record(page: Page, v: number, h: boolean) {
  await page.evaluate(({ BOARD, v, h }) => {
    const w = window as unknown as { __rec: { t: number; a: number }[]; __on: boolean };
    w.__rec = []; w.__on = true;
    const t0 = performance.now();
    const tick = () => {
      if (!w.__on) return;
      const r = document.querySelector(`${BOARD} [data-v="${v}"]`)!.getBoundingClientRect();
      w.__rec.push({ t: performance.now() - t0, a: h ? r.x : r.y });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }, { BOARD, v, h });
  return {
    now: () => page.evaluate(() => (window as unknown as { __rec: { t: number }[] }).__rec.at(-1)?.t ?? 0),
    stop: () => page.evaluate(() => {
      const w = window as unknown as { __rec: { t: number; a: number }[]; __on: boolean };
      w.__on = false;
      return w.__rec;
    }),
  };
}

function thumb(cdp: CDPSession) {
  const send = (type: "touchStart" | "touchMove" | "touchEnd" | "touchCancel", x = 0, y = 0) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" || type === "touchCancel" ? [] : [{ x, y }] });
  return {
    down: (x: number, y: number) => send("touchStart", x, y),
    move: (x: number, y: number) => send("touchMove", x, y),
    up: () => send("touchEnd"),
    cancel: () => send("touchCancel"),
  };
}

/** Where car v is along its own axis, from its inline left/top (cells) */
const cellOf = (page: Page, v: number) => page.locator(`${BOARD} [data-v="${v}"]`).evaluate((el: HTMLElement) => {
  const h = el.offsetWidth > el.offsetHeight;
  return Math.round((parseFloat(h ? el.style.left : el.style.top) * 6) / 100);
});

test.describe("Unblock on a touch phone", () => {
  test.beforeEach(async ({ page, player }) => {
    player.setNow(`${DAY}T13:00:00+08:00`);
    await player.reset(DAY);
    await openCity(page, player, { showAnswer: false });
    await page.goto("/games/unblock");
    await page.getByRole("button", { name: "Ойлголоо, эхлэх" }).click();
    await expect(page.locator(`${BOARD} button[data-v]`).first()).toBeVisible();
    await page.waitForTimeout(300);
  });

  test("the car follows the thumb 1:1, snaps in ~120 ms, never steps back", async ({ page, context }) => {
    const cdp = await context.newCDPSession(page);
    const finger = thumb(cdp);
    const car = (await cars(page)).find((c) => c.hi >= 1)!;
    expect(car, "a car with room to move").toBeTruthy();
    // No CSS transition on the cars: nothing eases left/top behind the drag
    const transition = await page.locator(`${BOARD} [data-v="${car.v}"]`).evaluate((el) => getComputedStyle(el).transitionDuration);
    expect(transition).toBe("0s");

    const rec = await record(page, car.v, car.h);
    await finger.down(car.x, car.y);
    const target = 0.7 * car.cell;
    for (let k = 1; k <= 14; k++) {
      const along = (target * k) / 14;
      const drift = Math.sin(k) * 6; // the thumb wobbles sideways; only the car's own axis counts
      await finger.move(car.x + (car.h ? along : drift), car.y + (car.h ? drift : along));
      await page.waitForTimeout(16);
    }
    await page.waitForTimeout(80);
    const released = await rec.now();
    await finger.up();
    await page.waitForTimeout(400);
    const frames = await rec.stop();
    const start = frames[0].a;
    const during = frames.filter((f) => f.t <= released).map((f) => f.a - start);
    const after = frames.filter((f) => f.t > released).map((f) => ({ t: f.t - released, off: f.a - start }));

    // 1:1 under the thumb, never backwards while dragging forward
    expect(during.at(-1)!).toBeCloseTo(target, 0);
    for (let k = 1; k < during.length; k++) expect(during[k]).toBeGreaterThanOrEqual(during[k - 1] - 0.5);
    // The snap: only towards the next cell, and done within ~250 ms of letting go (CDP adds ~60 ms)
    let prev = during.at(-1)!;
    for (const f of after) { expect(f.off).toBeGreaterThanOrEqual(prev - 0.5); prev = f.off; }
    const settled = after.find((f) => Math.abs(f.off - car.cell) < 0.5);
    expect(settled, "settled on the next cell").toBeTruthy();
    expect(settled!.t).toBeLessThan(250);
    await expect(page.locator("strong[aria-live]")).toHaveText("1");
    expect(await cellOf(page, car.v)).toBe(car.at + 1);
  });

  test("grabbed again mid-snap, the car stops under the thumb", async ({ page, context }) => {
    const cdp = await context.newCDPSession(page);
    const finger = thumb(cdp);
    const car = (await cars(page)).find((c) => c.hi >= 1)!;
    await finger.down(car.x, car.y);
    for (let k = 1; k <= 8; k++) { await finger.move(car.x + (car.h ? car.cell * 0.4 * k / 8 : 0), car.y + (car.h ? 0 : car.cell * 0.4 * k / 8)); await page.waitForTimeout(16); }
    await finger.up(); // 0.4 cell: it snaps back home
    await page.waitForTimeout(30);
    await finger.down(car.x + (car.h ? car.cell * 0.3 : 0), car.y + (car.h ? 0 : car.cell * 0.3));
    await page.waitForTimeout(60); // the touch reaches the page
    const rec = await record(page, car.v, car.h);
    await page.waitForTimeout(300);
    const frames = await rec.stop();
    const spread = Math.max(...frames.map((f) => f.a)) - Math.min(...frames.map((f) => f.a));
    expect(spread, "held still under a still thumb").toBeLessThan(0.5);
    // …and it goes on from exactly there
    await finger.move(car.x + (car.h ? car.cell * 0.9 : 0), car.y + (car.h ? 0 : car.cell * 0.9));
    await page.waitForTimeout(50);
    await finger.up();
    await expect(page.locator("strong[aria-live]")).toHaveText("1");
    await expect.poll(() => cellOf(page, car.v)).toBe(car.at + 1);
  });

  test("moves are never taken back: not by a cancelled touch, the timer or a reload", async ({ page, context }) => {
    const cdp = await context.newCDPSession(page);
    const finger = thumb(cdp);
    const car = (await cars(page)).find((c) => c.hi >= 1)!;
    await finger.down(car.x, car.y);
    for (let k = 1; k <= 8; k++) { await finger.move(car.x + (car.h ? car.cell * k / 8 : 0), car.y + (car.h ? 0 : car.cell * k / 8)); await page.waitForTimeout(16); }
    await page.waitForTimeout(50);
    await finger.cancel(); // the phone cancels the touch (a call, a system gesture)
    await expect(page.locator("strong[aria-live]")).toHaveText("1");
    await expect.poll(() => cellOf(page, car.v)).toBe(car.at + 1);
    // The timer re-renders every second; nothing moves back
    await page.waitForTimeout(2_200);
    expect(await cellOf(page, car.v)).toBe(car.at + 1);
    await page.reload();
    await expect(page.locator("strong[aria-live]")).toHaveText("1");
    expect(await cellOf(page, car.v)).toBe(car.at + 1);
  });
});
