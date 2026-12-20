import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  workers: 1,
  use: { baseURL: "http://127.0.0.1:3103", browserName: "chromium" },
  webServer: [
    { command: "node tests/mock-openai.mjs", url: "http://127.0.0.1:3104/health", reuseExistingServer: false },
    {
      command: "npm run start -- --hostname 127.0.0.1 --port 3103",
      url: "http://127.0.0.1:3103",
      reuseExistingServer: false,
      env: { OPENAI_API_URL: "http://127.0.0.1:3104/v1/responses", OPENAI_API_KEY: "test-key" },
      timeout: 120000,
    },
  ],
});
