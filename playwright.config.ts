import { defineConfig, devices } from "@playwright/test";

// Browser E2E against the production build with a mocked Supabase backend (see tests/e2e/mock.ts).
// These are MOCK tests: they prove the UI, routing, accessibility and honest states — not real agent round trips.
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30_000,
  retries: 0,
  reporter: [["list"]],
  use: { baseURL: "http://localhost:4173/valeh-ai-academy/", trace: "off", reducedMotion: "reduce" },
  webServer: { command: "npx vite preview --port 4173 --strictPort", url: "http://localhost:4173/valeh-ai-academy/", reuseExistingServer: true, timeout: 60_000 },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
});
