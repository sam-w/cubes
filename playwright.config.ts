import { defineConfig } from "@playwright/test";

/** Own port, so the tests never collide with a `pnpm dev` server someone already has running. */
const PORT = Number(process.env.E2E_PORT ?? 4321);

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    viewport: { width: 1000, height: 700 },
    // Uses the installed Google Chrome, so no browser download is needed.
    // To use Playwright's own Chromium instead: `pnpm exec playwright install chromium`
    // and remove this line.
    channel: "chrome",
    // Software WebGL, so headless runs render the same on any machine.
    launchOptions: { args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] },
    trace: "retain-on-failure",
  },
  // Tests run against the production build, served by `vite preview`.
  webServer: {
    command: `pnpm build && pnpm preview --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
