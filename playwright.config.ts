import { defineConfig } from "@playwright/test";
import path from "path";

const e2eDatabaseUrl =
  process.env.E2E_DATABASE_URL ||
  "postgresql://postgres:postgres@localhost:55432/presciya_e2e?schema=public";
const backendDir = path.resolve(__dirname, "../backend");
const fixturePath = path.resolve(__dirname, "e2e/.fixture.json");

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  expect: {
    timeout: 20_000,
    toHaveScreenshot: {
      maxDiffPixelRatio: 0.03,
      threshold: 0.2,
      animations: "disabled",
      caret: "hide",
    },
  },
  globalSetup: require.resolve("./e2e/global-setup"),
  globalTeardown: require.resolve("./e2e/global-teardown"),
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://127.0.0.1:3100",
    viewport: { width: 1440, height: 900 },
    channel: "chrome",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
  },
  webServer: [
    {
      command: "npm start",
      cwd: backendDir,
      url: "http://127.0.0.1:5100/",
      reuseExistingServer: false,
      timeout: 240_000,
      env: {
        ...process.env,
        DATABASE_URL: e2eDatabaseUrl,
        PORT: "5100",
        APP_URL: "http://127.0.0.1:3100",
        CORS_ORIGIN: "http://127.0.0.1:3100",
        AUTH_RATE_LIMIT: "1000",
        GENERAL_RATE_LIMIT: "10000",
        PUBLIC_VERIFY_RATE_LIMIT: "1000",
        UPLOAD_STORAGE: "local",
      } as Record<string, string>,
    },
    {
      command: "npm run e2e:start",
      cwd: path.resolve(__dirname),
      url: "http://127.0.0.1:3100/login",
      reuseExistingServer: false,
      timeout: 240_000,
      env: {
        ...process.env,
        NEXT_PUBLIC_API_URL: "http://127.0.0.1:5100/api/v1",
      } as Record<string, string>,
    },
  ],
  metadata: {
    e2eDatabaseUrl,
    fixturePath,
  },
});
