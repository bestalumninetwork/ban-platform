import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";

// Node runs the script without a bundler, so an import inside lib/ that lacks
// its .ts ending stops it at once. The unit tests can't see that: Vitest finds
// such a file anyway.
describe("npm run import:members", () => {
  it("starts and prints the report for the synthetic list", () => {
    const run = spawnSync(
      process.execPath,
      ["--experimental-strip-types", "scripts/import-members.ts", "samples/members-list-synthetic.csv"],
      { encoding: "utf8", env: { PATH: process.env.PATH } as unknown as NodeJS.ProcessEnv },
    );
    expect(run.stderr).not.toContain("ERR_MODULE_NOT_FOUND");
    expect(run.status).toBe(0);
    expect(run.stdout.length).toBeGreaterThan(0);
  });
});
