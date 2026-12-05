import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { eslintSonarInstallMarker } from "./lint-sonarjs.js";

const repoRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
const oxlintConfig = join(repoRoot, ".oxlintrc.json");
const oxlintExecutable = join(repoRoot, "node_modules", ".bin", "oxlint");
const sonarjsConfig = join(repoRoot, "tools/eslint-sonar/eslint.config.js");
const depcruiseExecutable = join(repoRoot, "node_modules", ".bin", "depcruise");
const tsxExecutable = join(repoRoot, "node_modules", ".bin", "tsx");

type CommandResult = {
  status: number;
  output: string;
};

function execCommand(command: string, args: readonly string[], cwd: string): CommandResult {
  const result = spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
  const stdout = result.stdout ?? "";
  const stderr = result.stderr ?? "";
  return {
    status: result.status ?? 1,
    output: `${stdout}${stderr}`,
  };
}

/** Oxlint prints `plugin(rule-id)`; ESLint uses `plugin/rule-id`. */
function outputContainsRuleId(output: string, ruleId: string): boolean {
  if (output.includes(ruleId)) {
    return true;
  }
  const slash = ruleId.indexOf("/");
  if (slash === -1) {
    return output.includes(`(${ruleId})`) || output.includes(ruleId);
  }
  const plugin = ruleId.slice(0, slash);
  const rule = ruleId.slice(slash + 1);
  return output.includes(`${plugin}(${rule})`);
}

function assertLintReportsRule(result: CommandResult, expectedRuleId: string): void {
  expect.hasAssertions();
  expect(result.status, `expected exit 1 (findings), got ${result.status}\n${result.output}`).toBe(1);
  expect(
    outputContainsRuleId(result.output, expectedRuleId),
    `expected rule ${expectedRuleId} in output:\n${result.output}`,
  ).toBe(true);
}

function runOxlintOnFile(filePath: string, cwd: string = repoRoot, configPath: string = oxlintConfig): CommandResult {
  return execCommand(oxlintExecutable, ["-c", configPath, filePath], cwd);
}

function resolveEslintBin(): string {
  const marker = eslintSonarInstallMarker();
  const eslintSonarBin = join(dirname(marker), "bin", "eslint.js");
  if (!existsSync(eslintSonarBin)) {
    throw new Error(
      `missing eslint binary at ${eslintSonarBin} — run npm ci --prefix tools/eslint-sonar or vitest globalSetup`,
    );
  }
  return eslintSonarBin;
}

function runSonarjsOnFile(filePath: string, cwd: string = repoRoot, configPath: string = sonarjsConfig): CommandResult {
  return execCommand(
    process.execPath,
    [resolveEslintBin(), "-c", configPath, "--no-ignore", filePath],
    cwd,
  );
}

function mkRepoGateSelfDir(prefix: string): string {
  return mkdtempSync(join(repoRoot, prefix));
}

function materializeSonarjsWorkspaceConfig(): string {
  const eslintSonarDir = join(repoRoot, "tools/eslint-sonar");
  const template = readFileSync(sonarjsConfig, "utf8");
  const patched = template.replace('files: ["src/**/*.ts"]', 'files: ["gate-self-*/src/**/*.ts"]');
  const dest = join(eslintSonarDir, ".eslint-gate-self.generated.mjs");
  writeFileSync(dest, patched, "utf8");
  return dest;
}

function symlinkRepoFile(tempRoot: string, name: string): void {
  const link = join(tempRoot, name);
  if (!existsSync(link)) {
    symlinkSync(join(repoRoot, name), link, "file");
  }
}

function symlinkRepoNodeModules(tempRoot: string): void {
  const link = join(tempRoot, "node_modules");
  if (!existsSync(link)) {
    symlinkSync(join(repoRoot, "node_modules"), link, "dir");
  }
}

function materializeOxlintConfig(tempRoot: string): string {
  const dest = join(tempRoot, ".oxlintrc.json");
  writeFileSync(dest, readFileSync(oxlintConfig, "utf8"), "utf8");
  const toolsLink = join(tempRoot, "tools");
  if (!existsSync(toolsLink)) {
    symlinkSync(join(repoRoot, "tools"), toolsLink, "dir");
  }
  return dest;
}

function writeTempSrcOxlintSource(
  source: string,
  fileName: string,
): { lintTarget: string; cwd: string; oxlintConfig: string; cleanup: () => void } {
  const tempRoot = mkRepoGateSelfDir("gate-self-ox-");
  const srcDir = join(tempRoot, "src");
  mkdirSync(srcDir, { recursive: true });
  const scriptsDir = join(tempRoot, "scripts");
  mkdirSync(scriptsDir, { recursive: true });
  writeFileSync(join(scriptsDir, "probe-import.ts"), "export const probe = 1;\n", "utf8");
  symlinkRepoFile(tempRoot, "tsconfig.json");
  symlinkRepoNodeModules(tempRoot);
  const oxlintConfigPath = materializeOxlintConfig(tempRoot);
  const filePath = join(srcDir, fileName);
  writeFileSync(filePath, source, "utf8");
  return {
    lintTarget: join("src", fileName),
    cwd: tempRoot,
    oxlintConfig: oxlintConfigPath,
    cleanup: () => {
      rmSync(tempRoot, { recursive: true, force: true });
    },
  };
}

function runDepcruiseOnRoots(roots: readonly string[], cwd: string = repoRoot): CommandResult {
  return execCommand(depcruiseExecutable, ["--output-type", "err", ...roots], cwd);
}

function symlinkIntoWorkspace(workspaceRoot: string, name: string, targetType: "file" | "dir"): void {
  const link = join(workspaceRoot, name);
  if (!existsSync(link)) {
    symlinkSync(join(repoRoot, name), link, targetType);
  }
}

function assertDepcruiseReportsRule(result: CommandResult, ruleName: string): void {
  expect.hasAssertions();
  expect(result.status, `expected exit non-zero, got ${result.status}\n${result.output}`).not.toBe(0);
  expect(
    result.output.includes(ruleName),
    `expected rule ${ruleName} in output:\n${result.output}`,
  ).toBe(true);
}

function writeTempDepcruiseProbe(
  files: Readonly<Record<string, string>>,
): { roots: string[]; cwd: string; cleanup: () => void } {
  const workspaceRoot = mkdtempSync(join(tmpdir(), "gate-self-depcruise-"));
  symlinkIntoWorkspace(workspaceRoot, ".dependency-cruiser.ts", "file");
  symlinkIntoWorkspace(workspaceRoot, "tsconfig.json", "file");
  symlinkIntoWorkspace(workspaceRoot, "package.json", "file");
  symlinkIntoWorkspace(workspaceRoot, "node_modules", "dir");
  const scriptsDir = join(workspaceRoot, "scripts");
  mkdirSync(scriptsDir, { recursive: true });
  writeFileSync(join(scriptsDir, "probe-import.ts"), "export const probe = 1;\n", "utf8");
  const srcDir = join(workspaceRoot, "src");
  mkdirSync(srcDir, { recursive: true });
  for (const [fileName, source] of Object.entries(files)) {
    const filePath = join(srcDir, fileName);
    mkdirSync(dirname(filePath), { recursive: true });
    writeFileSync(filePath, source, "utf8");
  }
  return {
    roots: ["src"],
    cwd: workspaceRoot,
    cleanup: () => {
      rmSync(workspaceRoot, { recursive: true, force: true });
    },
  };
}

function writeTempOxlintSource(source: string, fileName: string): { filePath: string; cleanup: () => void } {
  const tempDir = mkdtempSync(join(tmpdir(), "gate-self-ox-"));
  const filePath = join(tempDir, fileName);
  writeFileSync(filePath, source, "utf8");
  return {
    filePath,
    cleanup: () => {
      rmSync(tempDir, { recursive: true, force: true });
    },
  };
}

function writeTempSonarjsSource(
  source: string,
  fileName: string,
): { lintTarget: string; eslintConfig: string; cleanup: () => void } {
  const tempRoot = mkRepoGateSelfDir("gate-self-sonar-");
  const srcDir = join(tempRoot, "src");
  mkdirSync(srcDir, { recursive: true });
  const eslintConfig = materializeSonarjsWorkspaceConfig();
  const filePath = join(srcDir, fileName);
  writeFileSync(filePath, source, "utf8");
  const lintTarget = relative(repoRoot, filePath).split(path.sep).join("/");
  return {
    lintTarget,
    eslintConfig,
    cleanup: () => {
      rmSync(tempRoot, { recursive: true, force: true });
    },
  };
}

describe("gate self-test harness", () => {
  it("treats exit 0 (no findings) as a failed canary expectation", () => {
    const { filePath, cleanup } = writeTempOxlintSource(
      "export function add(a: number, b: number): number {\n  return a + b;\n}\n",
      "clean.ts",
    );
    try {
      const result = runOxlintOnFile(filePath);
      expect(result.status).toBe(0);
      let harnessError = "";
      try {
        assertLintReportsRule(result, "typescript/no-explicit-any");
      } catch (error) {
        harnessError = String(error);
      }
      expect(harnessError, "canary harness must fail when lint reports no findings").toContain(
        "expected exit 1 (findings), got 0",
      );
    } finally {
      cleanup();
    }
  });
});

describe("gate self-tests (oxlint escape hatches)", () => {
  it.each([
    ["explicit any", "export const value: any = 1;\n", "any.ts", "typescript/no-explicit-any"],
    [
      "ts-ignore",
      "// @ts-ignore\nexport const value: unknown = 1;\n",
      "ts-ignore.ts",
      "typescript/ban-ts-comment",
    ],
    [
      "non-null assertion",
      "declare const maybe: string | undefined;\nexport const forced = maybe!;\n",
      "non-null.ts",
      "typescript/no-non-null-assertion",
    ],
    [
      "blanket eslint-disable",
      "/* eslint-disable */\nexport const value: any = 1;\n",
      "eslint-disable.ts",
      "unicorn/no-abusive-eslint-disable",
    ],
    [
      "empty catch",
      "export function swallow(): void {\n  try {\n    throw new Error(\"fail\");\n  } catch {}\n}\n",
      "empty-catch.ts",
      "no-empty",
    ],
    [
      "upcast as",
      "export const widened = \"x\" as string;\n",
      "as-upcast.ts",
      "typescript/consistent-type-assertions",
    ],
    [
      "double cast",
      "export const forced = (\"s\" as unknown) as number;\n",
      "as-double.ts",
      "typescript/consistent-type-assertions",
    ],
    [
      "angle-bracket assertion",
      "declare const raw: unknown;\nexport const text = <string>raw;\n",
      "as-angle.ts",
      "typescript/consistent-type-assertions",
    ],
    [
      "ts-expect-error with description",
      "// @ts-expect-error intentionally wrong for this canary\nexport const value: number = \"a\";\n",
      "ts-expect-error.ts",
      "typescript/ban-ts-comment",
    ],
    [
      "definite-assignment field",
      "export class Holder {\n  value!: number;\n}\n",
      "definite-field.ts",
      "osloer/no-definite-assignment",
    ],
    [
      "definite-assignment variable",
      "let later!: string;\nlater = \"a\";\nexport { later };\n",
      "definite-variable.ts",
      "osloer/no-definite-assignment",
    ],
  ] as const)("rejects %s with rule %s", (_label, source, fileName, ruleId) => {
    const { filePath, cleanup } = writeTempOxlintSource(source, fileName);
    try {
      expect.assertions(2);
      assertLintReportsRule(runOxlintOnFile(filePath), ruleId);
    } finally {
      cleanup();
    }
  });
});

describe("gate self-tests (allowed type constructs)", () => {
  it("allows as const and satisfies under the blanket assertion ban", () => {
    const { filePath, cleanup } = writeTempOxlintSource(
      'export const modes = ["a", "b"] as const;\nexport const config = { port: 1 } satisfies { port: number };\n',
      "allowed-constructs.ts",
    );
    try {
      const result = runOxlintOnFile(filePath);
      expect({ status: result.status, output: result.output }).toEqual({ status: 0, output: expect.any(String) });
    } finally {
      cleanup();
    }
  });
});

describe("gate self-tests (architecture boundaries)", () => {
  it("rejects src imports from scripts/", () => {
    const { lintTarget, cwd, oxlintConfig: oxConfig, cleanup } = writeTempSrcOxlintSource(
      'import * as scripts from "../scripts/probe-import.ts";\nexport const used = scripts;\n',
      "uses-scripts.ts",
    );
    try {
      expect.assertions(2);
      assertLintReportsRule(runOxlintOnFile(lintTarget, cwd, oxConfig), "no-restricted-imports");
    } finally {
      cleanup();
    }
  });
});

describe("gate self-tests (dependency-cruiser graph)", () => {
  it("auto-discovers the TypeScript config at the repo root", () => {
    expect(existsSync(join(repoRoot, ".dependency-cruiser.ts"))).toBe(true);
    expect(existsSync(join(repoRoot, ".dependency-cruiser.cjs"))).toBe(false);
  });

  it("rejects src imports from scripts/", () => {
    const { roots, cwd, cleanup } = writeTempDepcruiseProbe({
      "leak.ts": 'import "../scripts/probe-import.ts";\nexport const x = 1;\n',
    });
    try {
      expect.assertions(2);
      assertDepcruiseReportsRule(runDepcruiseOnRoots(roots, cwd), "src-not-scripts");
    } finally {
      cleanup();
    }
  });

  it("rejects circular imports", () => {
    const { roots, cwd, cleanup } = writeTempDepcruiseProbe({
      "m/a.ts": 'import "./b.js";\nexport const a = 1;\n',
      "m/b.ts": 'import "./a.js";\nexport const b = 1;\n',
    });
    try {
      expect.assertions(2);
      assertDepcruiseReportsRule(runDepcruiseOnRoots(roots, cwd), "no-circular");
    } finally {
      cleanup();
    }
  });

  it("fails when cruising zero modules (empty scope)", () => {
    const emptyDir = mkdtempSync(join(tmpdir(), "gate-self-depcruise-empty-"));
    try {
      const depcruiseOnly = runDepcruiseOnRoots([emptyDir]);
      expect(depcruiseOnly.status, "depcruise alone false-greens empty scope").toBe(0);

      const lintResult = execCommand(tsxExecutable, ["scripts/lint-deps.ts", emptyDir], repoRoot);
      expect(lintResult.status).toBe(1);
      expect(lintResult.output).toMatch(/0 modules/);
    } finally {
      rmSync(emptyDir, { recursive: true, force: true });
    }
  });
});

describe("gate self-tests (SonarJS shortcuts)", () => {
  it(
    "rejects trivial expect(true) assertions",
    () => {
      const { lintTarget, eslintConfig, cleanup } = writeTempSonarjsSource(
        `import { expect, it } from "vitest";\nit("bad", () => { expect(true).toBe(true); });\n`,
        "trivial.test.ts",
      );
      try {
        expect.assertions(2);
        assertLintReportsRule(
          runSonarjsOnFile(lintTarget, repoRoot, eslintConfig),
          "sonarjs/no-trivial-assertions",
        );
      } finally {
        cleanup();
      }
    },
    60_000,
  );
});