import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("node:fs", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs")>();
  return {
    ...actual,
    existsSync: vi.fn<(path: string) => boolean>(),
    readFileSync: vi.fn<(path: string, encoding?: string) => string | Buffer>(),
    writeFileSync: vi.fn<(path: string, data: string) => void>(),
    mkdirSync: vi.fn<(path: string, options?: { recursive?: boolean }) => void>(),
  };
});

vi.mock("node:child_process", () => ({
  spawnSync: vi.fn(),
}));

vi.mock("./run-npm.js", () => ({
  runNpm: vi.fn<(args: readonly string[], options?: { cwd?: string; stdio?: "inherit" | "pipe" }) => void>(),
}));

const { existsSync, readFileSync } = await import("node:fs");
const { spawnSync } = await import("node:child_process");
const { runNpm } = await import("./run-npm.js");
const {
  ensureEslintSonarjsDependencies,
  eslintSonarInstallMarker,
  eslintSonarInstallNeedsRefresh,
  runLintSonarjs,
} = await import("./lint-sonarjs.js");

const LOCK_BYTES = Buffer.from("eslint-sonar-lock-fixture");
const LOCK_DIGEST = createHash("sha256").update(LOCK_BYTES).digest("hex");

function mockFreshInstall(): void {
  vi.mocked(existsSync).mockImplementation((filePath) => filePath.toString().includes("eslint/package.json"));
  vi.mocked(readFileSync).mockImplementation((filePath) => {
    const normalized = filePath.toString();
    if (normalized.endsWith("package-lock.json")) {
      return LOCK_BYTES;
    }
    if (normalized.includes(".eslint-sonar-lock-sha256")) {
      return `${LOCK_DIGEST}\n`;
    }
    return "";
  });
}

describe("eslintSonarInstallMarker", () => {
  it("points at nested eslint package.json", () => {
    expect(eslintSonarInstallMarker()).toMatch(
      /tools[/\\]eslint-sonar[/\\]node_modules[/\\]eslint[/\\]package\.json$/,
    );
  });
});

describe("eslintSonarInstallNeedsRefresh", () => {
  afterEach(() => {
    vi.mocked(existsSync).mockReset();
    vi.mocked(readFileSync).mockReset();
  });

  it("returns true when eslint is not installed", () => {
    vi.mocked(existsSync).mockReturnValue(false);
    vi.mocked(readFileSync).mockReturnValue(LOCK_BYTES);
    expect(eslintSonarInstallNeedsRefresh()).toBe(true);
  });

  it("returns true when lockfile digest stamp is stale", () => {
    vi.mocked(existsSync).mockReturnValue(true);
    vi.mocked(readFileSync).mockImplementation((filePath) => {
      const normalized = filePath.toString();
      if (normalized.endsWith("package-lock.json")) {
        return LOCK_BYTES;
      }
      return "stale-stamp\n";
    });
    expect(eslintSonarInstallNeedsRefresh()).toBe(true);
  });

  it("returns false when stamp matches lockfile digest", () => {
    mockFreshInstall();
    expect(eslintSonarInstallNeedsRefresh()).toBe(false);
  });
});

describe("ensureEslintSonarjsDependencies", () => {
  afterEach(() => {
    vi.mocked(existsSync).mockReset();
    vi.mocked(readFileSync).mockReset();
    vi.mocked(runNpm).mockReset();
  });

  it("runs npm ci when install is stale", () => {
    vi.mocked(existsSync).mockReturnValue(false);
    vi.mocked(readFileSync).mockReturnValue(LOCK_BYTES);
    vi.mocked(existsSync).mockImplementationOnce(() => false).mockReturnValue(true);
    const marker = ensureEslintSonarjsDependencies(runNpm);
    expect(runNpm).toHaveBeenCalledWith(["ci", "--ignore-scripts"], expect.objectContaining({ stdio: "inherit" }));
    expect(marker).toMatch(/eslint[/\\]package\.json$/);
  });

  it("skips npm ci when lockfile digest matches", () => {
    mockFreshInstall();
    ensureEslintSonarjsDependencies(runNpm);
    expect(runNpm).not.toHaveBeenCalled();
  });
});

describe("runLintSonarjs", () => {
  afterEach(() => {
    vi.mocked(existsSync).mockReset();
    vi.mocked(readFileSync).mockReset();
    vi.mocked(spawnSync).mockReset();
  });

  it("invokes eslint after ensuring deps", () => {
    mockFreshInstall();
    vi.mocked(spawnSync).mockReturnValue({
      status: 0,
      pid: 1,
      output: [],
      stdout: "",
      stderr: "",
      signal: null,
    });
    const result = runLintSonarjs(["src"], { execPath: "/node" });
    expect(spawnSync).toHaveBeenCalled();
    expect(result.status).toBe(0);
  });
});