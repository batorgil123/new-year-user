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
  test("email then password, test users in developer mode, the city above the card", async ({ page, player }) => {
    await openBackstage(page, "2026-12-10T12:00:00+08:00");
    // The title is on the page once (not again behind the splash)
    expect(await page.locator("body").innerText().then((t) => t.split("MCSTechNight").length - 1)).toBe(1);
    // The top ~40% of the screen is city: the card is capped at 60% of it (it scrolls inside),
    // 12px off the bottom
    const card = (await page.locator("[aria-labelledby='login-title']").boundingBox())!;
    expect(card.y / page.viewportSize()!.height).toBeGreaterThanOrEqual(0.38);

    // Email first, the password only after "Үргэлжлүүлэх" (the check is stubbed: which domains
    // may sign in is backend config, and this account must stay passwordless)
    const password = page.getByLabel("Нууц үг", { exact: true });
    await expect(password).toHaveCount(0);
    await page.route(`${API}/auth/check`, (route) => route.fulfill({ json: { next: "login" } }));
    await page.getByLabel("Имэйл").fill(player.session.user.email);
    await page.getByRole("button", { name: "Үргэлжлүүлэх" }).click();
    await expect(password).toBeVisible();
    await expect(page.getByLabel("Имэйл")).toHaveAttribute("readonly", "");
    await page.getByRole("button", { name: "Имэйл солих" }).click();
    await expect(password).toHaveCount(0);

    await page.getByRole("button", { name: "Тест хэрэглэгчээр нэвтрэх" }).click();
    await page.getByRole("button", { name: new RegExp(player.session.user.email) }).click();
    await expect(page.getByText(/Тавтай морил/)).toBeVisible();
  });

  test("counts to the party, 24 Dec 17:00, then says it has started", async ({ page }) => {
    await openBackstage(page, "2026-12-24T16:59:56+08:00");
    const chip = page.locator("header [role='timer']");
    await expect(chip).toHaveAttribute("aria-label", "Шоу эхлэхэд");
    await expect(page.getByText("Шоу эхлэхэд", { exact: true })).toBeVisible();
    await expect(page.getByRole("status").filter({ hasText: "Шоу эхэллээ!" })).toBeVisible({ timeout: 10_000 });
    await expect(chip).toHaveText("Шоу эхэллээ!");
  });
});

test.describe("games section", () => {
  test("two tabs; the home screen has no leaderboard button", async ({ page, player }) => {
    player.setNow("2026-12-16T12:00:00+08:00");
    await openCity(page, player, { showAnswer: false });
    await expect(page.getByRole("button", { name: "Онооны самбар" })).toHaveCount(0);

    await openGames(page);
    await expect(page.getByRole("tab")).toHaveText(["Өнөөдрийн тоглоом", "Онооны самбар"]);
    await expect(page.locator("section[aria-label='Өдрийн тоглоом'] ol")).toBeVisible(); // the 11-day strip
    await page.getByRole("tab", { name: "Онооны самбар" }).click();
    await expect(page.locator("#board-title")).toHaveText("Онооны самбар");
    // Arrow keys move between the tabs
    await page.getByRole("tab", { name: "Онооны самбар" }).press("ArrowLeft");
    await expect(page.getByRole("tab", { name: "Өнөөдрийн тоглоом" })).toBeFocused();
    await expect(page.getByRole("tab", { name: "Өнөөдрийн тоглоом" })).toHaveAttribute("aria-selected", "true");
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

  test("DEV: «Нээлтийг урьдчилан харах» shows the real screens early", async ({ page, player }) => {
    player.setNow("2026-12-16T12:00:00+08:00");
    await openCity(page, player, { showAnswer: false });
    await openScreen(page, "Хөтөч", "Хөтөлбөр нээх");
    await expect(page.getByText("Тун удахгүй...")).toBeVisible();
    await page.getByRole("button", { name: "DEV", exact: true }).click();
    await page.getByRole("button", { name: /Нээлтийг урьдчилан харах/ }).click();
    await expect(page.getByText("Зочдыг угтах")).toBeVisible();
  });

  test("before the date the API answers only the date", async ({ player }) => {
    const closed = await player.get<{ open: boolean; content?: unknown }>("/winter/reveal/table");
    expect(closed.open).toBe(false);
    expect(closed.content).toBeUndefined();
    expect(Object.keys(closed).sort()).toEqual(["id", "open", "revealAt"]);
  });
});
