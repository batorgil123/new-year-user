import type { Page, Response } from "@playwright/test";
import { API, expect, openCity, openGames, test } from "./support";

// Backstage (login + party countdown), the games section's two tabs, and the agenda and table
// screens that stay behind the curtain until their reveal date (server config/reveals.ts).

/** Signed out, splash already seen, DEV clock at `now`. */
async function openBackstage(page: Page, now: string) {
  await page.addInitScript((iso) => {
    localStorage.removeItem("newYearSession");
    sessionStorage.setItem("mcstnSplashSeen", "1");
    if (!sessionStorage.getItem("mcstnDevNow")) sessionStorage.setItem("mcstnDevNow", JSON.stringify({ iso, setAt: Date.now() }));
  }, now);
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByLabel("Имэйл")).toBeVisible();
}

const tabBar = (page: Page) => page.getByRole("navigation");

// Words only the agenda and table content contain: none may reach the browser before the reveal.
// The table names are the sample tablemates only (not a seeded test user or a dev-fill player).
const AGENDA_WORDS = ["Зочдыг угтах", "Шагнал гардуулах", "Нууц Санта"];
const TABLE_NAMES = ["Мөнхөө", "Энхээ", "Саруул"];
// Field names the app's own code uses too, so checked in the API responses only
const TABLE_KEYS = ["tablemates", "members"];

test.describe("backstage", () => {
  test("email then password on a centered login card", async ({ page, player }) => {
    await openBackstage(page, "2026-12-10T12:00:00+08:00");
    // The title is on the page once (not again behind the splash)
    expect(await page.locator("body").innerText().then((t) => t.split("MCSTechNight").length - 1)).toBe(1);
    await expect.poll(async () => {
      const card = (await page.locator("[aria-labelledby='login-title']").boundingBox())!;
      return Math.abs(card.y + card.height / 2 - page.viewportSize()!.height / 2);
    }).toBeLessThan(1);

    // Email first, the password only after "Үргэлжлүүлэх" (the check is stubbed: which domains
    // may sign in is backend config, and this account must stay passwordless)
    const password = page.getByLabel("Нууц үг", { exact: true });
    await expect(password).toBeHidden();
    const emailBox = (await page.getByLabel("Имэйл", { exact: true }).boundingBox())!;
    const rememberBox = (await page.getByLabel("Имэйл сануулах").boundingBox())!;
    expect(rememberBox.y - emailBox.y - emailBox.height).toBeLessThan(24);
    await page.route(`${API}/auth/check`, (route) => route.fulfill({ json: { next: "login" } }));
    await page.getByLabel("Имэйл").fill(player.session.user.email);
    await page.getByRole("button", { name: "Үргэлжлүүлэх" }).click();
    await expect(password).toBeVisible();
    await expect(page.getByLabel("Имэйл", { exact: true })).toBeHidden();
    await page.getByRole("button", { name: "Имэйл солих" }).click();
    await expect(password).toBeHidden();
    await expect(page.getByLabel("Имэйл", { exact: true })).toBeVisible();

    await expect(page.getByRole("button", { name: "Тест хэрэглэгчээр нэвтрэх" })).toHaveCount(0);
    await page.route(`${API}/auth/login`, (route) => route.fulfill({ json: player.session }));
    await page.getByLabel("Имэйл").fill(player.session.user.email);
    await page.getByRole("button", { name: "Үргэлжлүүлэх" }).click();
    await password.fill("test-password");
    await page.getByRole("button", { name: "Нэвтрэх", exact: true }).click();
    await expect(page).toHaveURL(/\/countdown$/);
    await expect(tabBar(page).getByRole("button", { name: "Шинэ он" })).toHaveAttribute("aria-current", "true");
    await expect(page.getByRole("button", { name: "DEV", exact: true })).toHaveCount(0);
  });

  test("first sign-in shows password creation and confirmation together", async ({ page }) => {
    await openBackstage(page, "2026-12-10T12:00:00+08:00");
    await page.route(`${API}/auth/check`, (route) => route.fulfill({ json: { next: "register" } }));
    await page.getByLabel("Имэйл", { exact: true }).fill("new-user@example.mn");
    await page.getByRole("button", { name: "Үргэлжлүүлэх" }).click();
    await expect(page.getByLabel("Имэйл", { exact: true })).toBeHidden();
    await page.getByLabel("Шинэ нууц үг", { exact: true }).fill("abcdef");
    const confirm = page.getByLabel("Нууц үгээ давтана уу");
    const create = page.getByRole("button", { name: "Нууц үг үүсгээд нэвтрэх" });
    await expect(create).toBeDisabled();
    await confirm.fill("abcdef");
    await expect(create).toBeEnabled();
    await page.getByRole("button", { name: "Имэйл солих" }).click();
    await expect(confirm).toBeHidden();
    await expect(page.getByLabel("Имэйл", { exact: true })).toBeVisible();
  });

  test("counts to the party, 24 Dec 18:00, then says it has started", async ({ page }) => {
    await openBackstage(page, "2026-12-24T17:59:56+08:00");
    const chip = page.locator("header [role='timer']");
    await expect(chip).toHaveAttribute("aria-label", "Шоу эхлэхэд");
    await expect(page.getByText("Шоу эхлэхэд", { exact: true })).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "Шоу эхэллээ!" })).toBeVisible({ timeout: 10_000 });
    await expect(chip).toHaveText("Шоу эхэллээ!");
  });
});

test("mobile building card collapses and reopens above the navbar", async ({ page, player }) => {
  await openCity(page, player, { showAnswer: false });
  const nav = tabBar(page);
  await nav.getByRole("button", { name: "Гацуур" }).click();
  const card = page.locator("#building-sheet");
  const action = card.getByRole("button", { name: "Тайзан дээр гарах" });
  await expect(action).toBeVisible();
  await card.getByRole("button", { name: "Хаах" }).click();
  await expect(card).toBeHidden();

  const restore = page.getByRole("button", { name: "Гацуур картыг дэлгэх" });
  await expect(restore).toBeVisible();
  await restore.click();
  await expect(action).toBeVisible();
  await expect(restore).toHaveCount(0);

  await card.getByRole("button", { name: "Хаах" }).click();
  await nav.getByRole("button", { name: "Шинэ он" }).click();
  await expect(card.getByRole("button", { name: "Тоололд орох" })).toBeVisible();

  await nav.getByRole("button", { name: "Гацуур" }).click();
  await expect(card).toBeHidden();
  await expect(restore).toBeVisible();
  await restore.click();
  await expect(action).toBeVisible();
});

test.describe("games section", () => {
  test("two tabs; the home screen has no leaderboard button", async ({ page, player }) => {
    player.setNow("2026-12-16T12:00:00+08:00");
    await openCity(page, player, { showAnswer: false });
    await expect(page.getByRole("button", { name: "Онооны самбар" })).toHaveCount(0);

    await openGames(page);
    await expect(page.getByRole("tab")).toHaveText(["Өнөөдрийн challenge", "Онооны самбар"]);
    await expect(page.locator("section[aria-label='Өдрийн challenge'] ol")).toBeVisible(); // the 11-day strip
    await page.getByRole("tab", { name: "Онооны самбар" }).click();
    await expect(page.locator("#board-title")).toHaveText("Онооны самбар");
    // Arrow keys move between the tabs
    await page.getByRole("tab", { name: "Онооны самбар" }).press("ArrowLeft");
    await expect(page.getByRole("tab", { name: "Өнөөдрийн challenge" })).toBeFocused();
    await expect(page.getByRole("tab", { name: "Өнөөдрийн challenge" })).toHaveAttribute("aria-selected", "true");
  });
});

/** Every API response body and every script the page loads, to search for leaked content. */
function record(page: Page) {
  const api: string[] = [];
  const scripts: Promise<string>[] = [];
  page.on("response", (r: Response) => {
    if (r.url().startsWith(API) && r.request().method() === "GET") api.push(r.url());
    if (r.request().resourceType() === "script") scripts.push(r.text().catch(() => ""));
  });
  return { api, scripts: () => Promise.all(scripts) };
}

async function openScreen(page: Page, tab: "Хөтөч" | "Ширээ", action: string) {
  await tabBar(page).getByRole("button", { name: tab }).click();
  await page.getByRole("button", { name: action }).click();
}

test.describe("agenda and table before the reveal", () => {
  test("closed curtain and countdown; the content is in no response and no script", async ({ page, player }) => {
    player.setNow("2026-12-20T23:59:00+08:00");
    const seen = record(page);
    const bodies: string[] = [];
    page.on("response", async (r) => {
      if (r.url().startsWith(API)) bodies.push(await r.text().catch(() => ""));
    });
    await openCity(page, player, { showAnswer: false });

    await openScreen(page, "Хөтөч", "Хөтөлбөр нээх");
    const soon = page.locator("section[aria-labelledby='soon-title']");
    await expect(soon.getByText("Тун удахгүй...")).toBeVisible();
    await expect(soon.getByRole("heading")).toHaveText("Run of Show");
    await expect(soon.getByText("Хөшиг 12-р сарын 21-нд нээгдэнэ")).toBeVisible();
    await expect(soon.getByRole("timer")).toBeVisible();

    await tabBar(page).getByRole("button", { name: "Ширээ" }).click();
    await expect(page.locator("section[aria-labelledby='soon-title']").getByRole("heading")).toHaveText("Your Table");

    expect(seen.api.some((u) => u.endsWith("/winter/reveal/agenda"))).toBe(true);
    const text = bodies.join("\n") + (await seen.scripts()).join("\n");
    for (const word of [...AGENDA_WORDS, ...TABLE_NAMES]) expect(text, word).not.toContain(word);
    for (const word of TABLE_KEYS) expect(bodies.join("\n"), word).not.toContain(word);
  });

  test("the date passing opens the screen", async ({ page, player }) => {
    player.setNow("2026-12-21T00:00:05+08:00");
    await openCity(page, player, { showAnswer: false });
    await openScreen(page, "Хөтөч", "Хөтөлбөр нээх");
    await expect(page.getByText("Зочдыг угтах")).toBeVisible();
    await tabBar(page).getByRole("button", { name: "Ширээ" }).click();
    await expect(page.getByText("Ширээний хүмүүс")).toBeVisible();
  });

  test("a test override shows the real screens early", async ({ page, player }) => {
    player.setNow("2026-12-16T12:00:00+08:00");
    await openCity(page, player, { showAnswer: false });
    await openScreen(page, "Хөтөч", "Хөтөлбөр нээх");
    await expect(page.getByText("Тун удахгүй...")).toBeVisible();
    await page.evaluate(() => sessionStorage.setItem("mcstnDevReveal", "1"));
    await page.reload();
    await expect(page.getByText("Зочдыг угтах")).toBeVisible();
  });

  test("before the date the API answers only the date", async ({ player }) => {
    const closed = await player.get<{ open: boolean; content?: unknown }>("/winter/reveal/table");
    expect(closed.open).toBe(false);
    expect(closed.content).toBeUndefined();
    expect(Object.keys(closed).sort()).toEqual(["id", "open", "revealAt"]);
  });
});
