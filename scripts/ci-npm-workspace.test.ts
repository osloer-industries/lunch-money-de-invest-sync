import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("./run-npm.js", () => ({
  runNpm: vi.fn<(args: readonly string[], options?: { cwd?: string; stdio?: "inherit" | "pipe" }) => void>(),
}));

const { runNpm } = await import("./run-npm.js");
const { runCiNpmWorkspace } = await import("./ci-npm-workspace.js");
const inheritStdio = { stdio: "inherit" } as const;
const rootCiArgs = ["ci", "--ignore-scripts"] as const;
const eslintSonarPrefixArgs = ["ci", "--ignore-scripts", "--prefix", "tools/eslint-sonar"] as const;

describe("runCiNpmWorkspace", () => {
  afterEach(() => {
    vi.mocked(runNpm).mockReset();
  });

  it("runs root npm ci by default", () => {
    runCiNpmWorkspace({ runInstall: runNpm });
    expect(runNpm).toHaveBeenCalledTimes(1);
    expect(runNpm).toHaveBeenCalledWith(rootCiArgs, inheritStdio);
  });

  it("installs nested eslint-sonar when requested", () => {
    runCiNpmWorkspace({ runInstall: runNpm, installEslintSonar: true });
    expect(runNpm).toHaveBeenCalledTimes(2);
    expect(runNpm).toHaveBeenNthCalledWith(2, eslintSonarPrefixArgs, inheritStdio);
  });

  it("skips root npm ci when skipRootCi is set", () => {
    runCiNpmWorkspace({ runInstall: runNpm, skipRootCi: true, installEslintSonar: true });
    expect(runNpm).toHaveBeenCalledTimes(1);
    expect(runNpm).toHaveBeenCalledWith(eslintSonarPrefixArgs, inheritStdio);
  });
});