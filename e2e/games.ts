import type { Locator, Page } from "@playwright/test";
import { API, SCHEDULE, expect, type Game, type Player } from "./support";

// How the e2e tests play each game through the real screens. The answers come from a separate
// test-side request with the dev "show answer" header (never from the page), so the same steps
// work with "show answer" on or off in the browser.

const MIN_MS = 5_500; // the server rejects a finish under 5 s (§8)

export const isCall = (path: string) => (r: { url(): string; request(): { method(): string } }) =>
  r.url() === `${API}${path}` && r.request().method() !== "OPTIONS";

/** The number in the results card's points box. */
async function resultScore(screen: Locator) {
  const results = screen.locator("[data-results]");
  await expect(results).toBeVisible();
  const text = await results.locator("strong").nth(1).innerText();
  return Number(text.replace(/\D/g, ""));
}

/** Click and wait for the server's answer to that click. */
async function act(page: Page, target: Locator, path = "/games/mini/move") {
  const [res] = await Promise.all([page.waitForResponse(isCall(path)), target.click()]);
  expect(res.status(), await res.text()).toBeLessThan(300);
  return res.json() as Promise<{ phase: string }>;
}

const pause = (page: Page, since: number) => page.waitForTimeout(Math.max(0, since + MIN_MS - Date.now()));
const textButton = (scope: Locator, text: string) => scope.locator(`button:text-is("${text}")`);
const miniScreen = (page: Page) => page.locator("section[aria-labelledby='mini-title']");

/** How-to screen → "Ойлголоо, эхлэх"; then the day's solution, fetched outside the browser. */
async function startMini(page: Page, player: Player) {
  const screen = miniScreen(page);
  await expect(screen.getByText("Хэрхэн тоглох вэ?")).toBeVisible();
  await act(page, screen.getByRole("button", { name: "Ойлголоо, эхлэх" }), "/games/mini/start");
  const at = Date.now();
  const { devSolution } = await player.get<{ devSolution: Record<string, unknown> }>("/games/mini/state", true);
  expect(devSolution, "dev answer for the test").toBeTruthy();
  player.solution = devSolution;
  return { screen, solution: devSolution, at };
}

type Play = (page: Page, player: Player, day: string) => Promise<number>;

export const PLAY: Record<Game, Play> = {
  /** Q1 right, Q2 wrong, Q3 right (on the 14th Q1 is also refreshed mid-question). */
  async trivia(page, player, day) {
    const screen = page.locator("section[aria-labelledby='trivia-title']");
    await act(page, screen.getByRole("button", { name: "Тоглож эхлэх" }), "/games/trivia/start");
    for (const position of [1, 2, 3]) {
      await expect(screen.getByText(`Асуулт ${position}/3`)).toBeVisible();
      if (day === SCHEDULE[0].day && position === 1) {
        // A reload stays on /games/trivia and reopens the question: nothing is reset, it's the
        // same question and the server timer kept running
        const question = await screen.locator("h2").innerText();
        await page.waitForTimeout(2_000);
        await page.reload();
        await expect(page).toHaveURL(/\/games\/trivia$/);
        await expect(screen.locator("h2")).toHaveText(question);
        expect(Number(await screen.getByRole("timer").innerText())).toBeLessThanOrEqual(18);
      }
      const { question } = await player.get<{ question: { devAnswerSlot: number } }>("/games/trivia/state", true);
      const options = screen.locator("button").filter({ hasText: /^[A-D]/ });
      await expect(options).toHaveCount(4);
      const slot = position === 2 ? (question.devAnswerSlot + 1) % 4 : question.devAnswerSlot;
      await act(page, options.nth(slot), "/games/trivia/answer");
      await expect(screen.getByRole("status")).toContainText(position === 2 ? "Буруу" : "Зөв!");
      await screen.getByRole("button", { name: position === 3 ? "Дүнгээ харах" : "Дараагийн асуулт" }).click();
    }
    await expect(screen.locator("[data-results]")).toContainText("2/3 зөв");
    return resultScore(screen);
  },

  /**
   * Turn each tray domino by tapping it, then drag it onto its two cells, alternating mouse and
   * finger (real touch events through CDP, as a phone sends them). Before that, one domino is
   * dropped, tapped on the board and dragged back off to the tray. The board submits once
   * every rule holds.
   */
  async dominoes(page, player) {
    const { screen, solution, at } = await startMini(page, player);
    const placements = solution.placements as { domino: number; a: number; b: number }[];
    const { data } = await player.get<{ data: { cells: [number, number][]; dominoes: [number, number][] } }>("/games/mini/state");
    const cdp = await page.context().newCDPSession(page);
    const centre = async (target: Locator) => {
      const box = (await target.boundingBox())!;
      return { x: box.x + box.width / 2, y: box.y + box.height / 2, box };
    };
    const cellAt = (i: number) => screen.locator(`[data-cell="${i}"]`);
    const drag = async (from: { x: number; y: number }, to: { x: number; y: number }, touch: boolean) => {
      const steps = 8;
      const at = (k: number) => ({ x: from.x + ((to.x - from.x) * k) / steps, y: from.y + ((to.y - from.y) * k) / steps });
      if (!touch) {
        await page.mouse.move(from.x, from.y);
        await page.mouse.down();
        for (let k = 1; k <= steps; k++) await page.mouse.move(at(k).x, at(k).y);
        await page.mouse.up();
        return;
      }
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [from] });
      for (let k = 1; k <= steps; k++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [at(k)] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    };
    // 0 → right, 1 → down, 2 → left, 3 → up; the held half lands on the cell under the pointer
    const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]];
    const heldHalf = (box: { x: number; y: number; width: number; height: number }, dir: number) => {
      const [dr, dc] = DIRS[dir];
      return { x: box.x + box.width / 2 - (dc * box.width) / 4, y: box.y + box.height / 2 - (dr * box.height) / 4 };
    };

    // Drop the first domino lying flat, tap it on the board (it turns), drag it off: back in the tray
    const first = placements[0];
    // Any cell with a neighbour on its right
    const free = data.cells.findIndex(([r, c]) => data.cells.some(([r2, c2]) => r2 === r && c2 === c + 1));
    const trayItem = (d: number) => screen.locator(`[data-domino="${d}"]`);
    const startBox = (await centre(trayItem(first.domino))).box;
    await drag(heldHalf(startBox, 0), await centre(cellAt(free)), false);
    const placed = screen.locator("[class*=placed]");
    await expect(placed).toHaveCount(1);
    await expect(placed.locator("[data-dir]")).toHaveAttribute("data-dir", "0");
    const flat = (await placed.boundingBox())!;
    await placed.click({ position: { x: flat.width / 4, y: flat.height / 2 } });
    await expect(placed.locator("[data-dir]")).not.toHaveAttribute("data-dir", "0");
    const hint = (await screen.locator("[class*=hint]").boundingBox())!;
    await drag(await centre(placed), { x: hint.x + hint.width / 2, y: hint.y + hint.height / 2 }, true);
    await expect(placed).toHaveCount(0);
    await expect(trayItem(first.domino)).toBeVisible();

    await pause(page, at);
    for (const [n, p] of placements.entries()) {
      const [ra, ca] = data.cells[p.a];
      const [rb, cb] = data.cells[p.b];
      const dir = cb === ca + 1 ? 0 : rb === ra + 1 ? 1 : cb === ca - 1 ? 2 : 3;
      const item = trayItem(p.domino);
      // A tray domino turns in its slot (a CSS turn); a sent-back one keeps its last turn
      const current = Number(await item.getAttribute("data-turn"));
      for (let k = 0; k < (dir - current + 4) % 4; k++) await item.click();
      await expect(item).toHaveAttribute("data-turn", String(dir));
      await page.waitForTimeout(200); // the 150 ms turn, so the box below is the final one
      const from = heldHalf((await item.boundingBox())!, dir);
      const to = await centre(cellAt(p.a));
      if (n < placements.length - 1) await drag(from, to, n % 2 === 1);
      else {
        const [res] = await Promise.all([page.waitForResponse(isCall("/games/mini/submit")), drag(from, to, n % 2 === 1)]);
        expect(res.status(), await res.text()).toBeLessThan(300);
      }
    }
    return resultScore(screen);
  },

  /** One wrong guess (2 + 2 words from two groups), then the 4 groups tile by tile. */
  async connections(page, player) {
    const { screen, solution, at } = await startMini(page, player);
    const groups = solution.groups as { words: string[] }[];
    const guess = async (words: string[]) => {
      for (const w of words) await textButton(screen, w).click();
      return act(page, screen.getByRole("button", { name: "Илгээх" }));
    };
    await guess([...groups[0].words.slice(0, 2), ...groups[1].words.slice(0, 2)]);
    await expect(screen.getByRole("status")).toContainText("Буруу байна");
    // A wrong guess stays selected so the player can change one word; start clean
    await screen.getByRole("button", { name: "Цуцлах" }).click();
    await pause(page, at);
    for (const g of groups) await guess(g.words);
    return resultScore(screen);
  },

  /** A wrong word typed on the on-screen keyboard, then the right one: solved in 2. */
  async wordguess(page, player) {
    const { screen, solution, at } = await startMini(page, player);
    const word = String(solution.word);
    const wrong = word === "БАЯРТ" ? "САРАН" : "БАЯРТ";
    const type = async (w: string) => {
      for (const c of w) await textButton(screen, c).click();
      return act(page, screen.getByRole("button", { name: "Илгээх" }));
    };
    await type(wrong);
    await pause(page, at);
    await type(word);
    return resultScore(screen);
  },

  /** One slide and «Дахин эхлэх» (counter back to 0), then the shortest solution, dragged move by move. */
  async unblock(page, player) {
    const { screen, solution, at } = await startMini(page, player);
    const path = solution.path as { v: number; to: number }[];
    const board = screen.getByRole("group", { name: "Зогсоол" });
    const counter = screen.locator("strong[aria-live]");
    const car = (v: number) => board.locator(`[data-v="${v}"]`);
    // Position along its own axis, from the inline style (the slide animation doesn't change it)
    const posOf = async (v: number) => car(v).evaluate((el: HTMLElement) => {
      const h = el.offsetWidth > el.offsetHeight;
      return Math.round((parseFloat(h ? el.style.left : el.style.top) * 6) / 100);
    });
    const slide = async ({ v, to }: { v: number; to: number }) => {
      await page.waitForTimeout(200); // let the last slide settle under the pointer
      const from = await posOf(v);
      const box = (await car(v).boundingBox())!;
      const cell = (await board.boundingBox())!.width / 6;
      const h = box.width > box.height;
      const [x, y] = [box.x + Math.min(box.width, box.height) / 2, box.y + Math.min(box.width, box.height) / 2];
      const d = (to - from) * cell;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + (h ? d / 2 : 0), y + (h ? 0 : d / 2), { steps: 4 });
      await page.mouse.move(x + (h ? d : 0), y + (h ? 0 : d), { steps: 4 });
      await page.mouse.up();
      await expect.poll(() => posOf(v)).toBe(to);
    };
    await expect(counter).toHaveText("0");
    await slide(path[0]);
    await expect(counter).toHaveText("1");
    await screen.getByRole("button", { name: "Дахин эхлэх" }).click();
    await expect(counter).toHaveText("0");
    for (const [i, m] of path.entries()) {
      // The server rejects a finish under 10 s
      if (i === path.length - 1) await pause(page, at + 5_000);
      await slide(m);
    }
    await expect(counter).toHaveText(String(path.length));
    return resultScore(screen);
  },

  /** Rows all 7 gates on the keyboard, into the right lane each time. */
  async boat(page, player) {
    await rowBoat(page, player, () => true);
    return resultScore(miniScreen(page));
  },
};

const LANE_X = [-1.5, -0.5, 0.5, 1.5];

/**
 * Holds A or L until the boat is near the lane's centre, from the canvas's data-x readout.
 * The key comes up about a third of a lane early: the boat glides on that far.
 */
async function steerTo(page: Page, canvas: Locator, lane: number) {
  const x = async () => Number(await canvas.getAttribute("data-x"));
  for (let tries = 0; tries < 6; tries++) {
    const d = LANE_X[lane] - (await x());
    if (Math.abs(d) <= 0.2) return;
    const key = d > 0 ? "KeyL" : "KeyA";
    await page.keyboard.down(key);
    await expect.poll(async () => Math.sign(d) * (LANE_X[lane] - (await x())), { intervals: [10], timeout: 3_000 })
      .toBeLessThanOrEqual(0.35);
    await page.keyboard.up(key);
    await page.waitForTimeout(400);
  }
}

/**
 * How-to → avatar pick → the race. Before each answer gate the boat steers into the right lane,
 * or one lane over when `right(i)` is false (that crash ends the run). `onGate` runs while each
 * question shows and once its gate is decided (the screenshot run uses it).
 */
export async function rowBoat(page: Page, player: Player, right: (i: number) => boolean,
  onGate?: (i: number, when: "question" | "result") => Promise<void>) {
  const screen = miniScreen(page);
  await expect(screen.getByText("Хэрхэн тоглох вэ?")).toBeVisible();
  await screen.getByRole("button", { name: "Дараах" }).click();
  await expect(screen.getByRole("radiogroup", { name: "Сэлүүрчнээ сонго" })).toBeVisible();
  await act(page, screen.getByRole("button", { name: "Завиндаа суух" }), "/games/mini/start");
  const { devSolution } = await player.get<{ devSolution: { lanes: number[] } }>("/games/mini/state", true);
  player.solution = devSolution;

  const race = page.getByRole("application");
  const canvas = race.locator("canvas");
  const steps = race.locator("ol[aria-label='Явц'] li");
  for (let i = 0; i < 7; i++) {
    // The question shows once the boat passes its gate (the server reveals it then)
    await expect(race.getByText(`Асуулт ${i + 1} / 7`, { exact: true })).toBeVisible({ timeout: 20_000 });
    const lane = right(i) ? devSolution.lanes[i] : (devSolution.lanes[i] + 1) % 4;
    await steerTo(page, canvas, lane);
    await onGate?.(i, "question");
    await expect(steps.nth(i)).toHaveAttribute("data-s", right(i) ? "done" : "wrong", { timeout: 20_000 });
    await onGate?.(i, "result");
    if (!right(i)) break;
  }
  // The crash or finish animation, then the results
  await expect(screen.locator("[data-results]")).toBeVisible({ timeout: 15_000 });
}

/** What each scripted run should score (server rules, §6 and §8). */
export const EXPECTED: Record<Game, (score: number) => void> = {
  // 2 right answers: 200 each + speed bonus; the wrong one is 0
  trivia: (s) => expect(s).toBeGreaterThanOrEqual(400 + 200),
  dominoes: (s) => expect(s).toBe(1000), // under 2 minutes
  connections: (s) => expect(s).toBe(900), // 600 + 3 unused mistakes × 100
  wordguess: (s) => expect(s).toBe(950), // 600 + 350 for 2 guesses
  unblock: (s) => expect(s).toBe(1000), // the shortest solution: full move bonus
  // 7 gates: 100 each + up to 40 for aim, + 20 for the finish
  boat: (s) => { expect(s).toBeGreaterThanOrEqual(720); expect(s).toBeLessThanOrEqual(1000); },
};
