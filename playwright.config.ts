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
      env: { OPENAI_API_URL: "http://127.0.0.1:3104/v1/responses", OPENAI_API_KEY: "test-key", CODESAGE_ACCESS_PASSWORD: "a-strong-example-password-for-tests", UPSTASH_REDIS_REST_URL: "http://127.0.0.1:3104/redis", UPSTASH_REDIS_REST_TOKEN: "test-token" },
      timeout: 120000,
    },
  ],
});
