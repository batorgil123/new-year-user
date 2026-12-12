import { defineConfig } from "@playwright/test";

// Step 8 (GAMES_SPEC §12): browser tests that play every game day in developer mode.
// Uses the installed Chrome (no browser download) and the local dev servers; starts them if they
// aren't running. Needs Mongo running and `npm run seed:dev` done in new-year-backend.

const API = process.env.E2E_API_URL ?? "http://localhost:4000/api";

export default defineConfig({
  testDir: "./e2e",
  // Each worker plays as its own test account (test1–4), so days run side by side
  fullyParallel: true,
  workers: 4,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  retries: 0,
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    channel: "chrome",
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    locale: "mn-MN",
    timezoneId: "Asia/Ulaanbaatar",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      command: "npm run start:dev",
      cwd: "../new-year-backend",
      url: `${API}/games/leaderboard`,
      reuseExistingServer: true,
      timeout: 120_000,
    },
    {
      command: "npm run dev",
      env: { NEXT_PUBLIC_E2E_GAME_OVERRIDES: "true" },
      url: "http://localhost:3000",
      reuseExistingServer: true,
      timeout: 120_000,
    },
  ],
});
