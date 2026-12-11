import { execFileSync } from "node:child_process";

/** Runs the E2E database helper (see db.ts) in a separate tsx process. */
function runDbHelper(...args: string[]): void {
  execFileSync("pnpm", ["exec", "tsx", "tests/e2e/helpers/db.ts", ...args], { stdio: "inherit" });
}

export const resetBookableWindow = () => runDbHelper("reset");
export const fillAllSlotsExcept = (keep: number) => runDbHelper("fill-except", String(keep));
