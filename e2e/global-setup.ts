import { execFileSync } from "child_process";
import path from "path";

const backendDir = path.resolve(__dirname, "../../backend");
const fixturePath = path.resolve(__dirname, ".fixture.json");
const databaseUrl =
  process.env.E2E_DATABASE_URL ||
  "postgresql://postgres:postgres@localhost:55432/presciya_e2e?schema=public";

export default async function globalSetup() {
  const env = {
    ...process.env,
    DATABASE_URL: databaseUrl,
    E2E_FIXTURE_PATH: fixturePath,
  };

  execFileSync("cmd.exe", ["/d", "/s", "/c", "npx.cmd prisma migrate deploy"], {
    cwd: backendDir,
    env,
    stdio: "inherit",
  });
  execFileSync("cmd.exe", ["/d", "/s", "/c", "npx.cmd prisma db seed"], {
    cwd: backendDir,
    env,
    stdio: "inherit",
  });
  execFileSync("cmd.exe", ["/d", "/s", "/c", "npx.cmd tsx scripts/e2e-fixture.ts create"], {
    cwd: backendDir,
    env,
    stdio: "inherit",
  });
}
