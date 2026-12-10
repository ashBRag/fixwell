import { execFileSync } from "node:child_process";
import { getTestDatabaseUrl } from "./helpers/test-db";

/** Applies committed migrations to the dedicated test database before the suite. */
export default function setup(): void {
  const testUrl = getTestDatabaseUrl();
  execFileSync("pnpm", ["exec", "prisma", "migrate", "deploy"], {
    env: { ...process.env, DATABASE_URL: testUrl },
    stdio: "inherit",
  });
}
