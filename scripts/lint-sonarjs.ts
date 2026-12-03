import { createHash } from "node:crypto";
import { spawnSync, type SpawnSyncReturns } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { runNpm } from "./run-npm.js";

const pkgDir = path.resolve(fileURLToPath(new URL("../tools/eslint-sonar", import.meta.url)));

export function eslintSonarInstallMarker(): string {
  return path.join(pkgDir, "node_modules", "eslint", "package.json");
}

function lockfileSha256(): string {
  const lockPath = path.join(pkgDir, "package-lock.json");
  return createHash("sha256").update(readFileSync(lockPath)).digest("hex");
}

function installStampPath(): string {
  return path.join(pkgDir, "node_modules", ".eslint-sonar-lock-sha256");
}

function readInstallStamp(): string | undefined {
  const stampPath = installStampPath();
  try {
    return readFileSync(stampPath, "utf8").trim();
  } catch {
    return undefined;
  }
}

export function writeEslintSonarInstallStamp(digest = lockfileSha256()): void {
  const stampPath = installStampPath();
  mkdirSync(path.dirname(stampPath), { recursive: true });
  writeFileSync(stampPath, `${digest}\n`, "utf8");
}

export function eslintSonarInstallNeedsRefresh(): boolean {
  const marker = eslintSonarInstallMarker();
  if (!existsSync(marker)) {
    return true;
  }
  return readInstallStamp() !== lockfileSha256();
}

export function ensureEslintSonarjsDependencies(runInstall = runNpm): string {
  const marker = eslintSonarInstallMarker();
  if (eslintSonarInstallNeedsRefresh()) {
    runInstall(["ci", "--ignore-scripts"], { cwd: pkgDir, stdio: "inherit" });
    writeEslintSonarInstallStamp();
  }
  if (!existsSync(marker)) {
    throw new Error(`missing eslint binary at ${marker} after npm ci`);
  }
  return marker;
}

export function runLintSonarjs(
  userArgs: readonly string[],
  options: {
    runInstall?: typeof runNpm;
    spawn?: typeof spawnSync;
    execPath?: string;
  } = {},
): SpawnSyncReturns<string | Buffer> {
  const runInstall = options.runInstall ?? runNpm;
  const spawn = options.spawn ?? spawnSync;
  const execPath = options.execPath ?? process.execPath;
  ensureEslintSonarjsDependencies(runInstall);
  const eslintBin = path.join(pkgDir, "node_modules", "eslint", "bin", "eslint.js");
  const configPath = path.join(pkgDir, "eslint.config.js");
  return spawn(execPath, [eslintBin, "-c", configPath, ...userArgs], {
    cwd: path.resolve(pkgDir, "..", ".."),
    stdio: "inherit",
  });
}

function isDirectExecution(moduleUrl: string, argvEntry: string | undefined): boolean {
  if (argvEntry === undefined) {
    return false;
  }
  return moduleUrl === pathToFileURL(path.resolve(argvEntry)).href;
}

if (isDirectExecution(import.meta.url, process.argv[1])) {
  const result = runLintSonarjs(process.argv.slice(2));
  process.exit(result.status ?? 1);
}