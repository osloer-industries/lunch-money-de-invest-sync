import { execFileSync } from "node:child_process";
import { readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ADR_REFERENCE = "AGENTS.md";

const ON_DISK_WALK_SKIP_DIRS = new Set([
  "node_modules",
  "dist",
  "coverage",
  ".git",
  "tools/eslint-sonar/node_modules",
]);

function gitExecutable(): string {
  return process.env.NO_CLAUDE_GIT_PATH ?? "git";
}

export function normalizeRepoPath(path: string): string {
  return path.replaceAll("\\", "/").trim();
}

/** True when a repo-relative path is a forbidden Claude Code instruction file. */
export function isForbiddenInstructionPath(normalizedPath: string): boolean {
  if (normalizedPath.length === 0) {
    return false;
  }
  if (normalizedPath === "CLAUDE.md" || normalizedPath.endsWith("/CLAUDE.md")) {
    return true;
  }
  if (normalizedPath === ".claude" || normalizedPath.startsWith(".claude/")) {
    return true;
  }
  return normalizedPath.includes("/.claude/");
}

export function findForbiddenTrackedInstructionFiles(
  trackedPaths: readonly string[],
): string[] {
  const violations: string[] = [];
  const seen = new Set<string>();
  for (const entry of trackedPaths) {
    const normalized = normalizeRepoPath(entry);
    if (normalized.length === 0) {
      continue;
    }
    if (isForbiddenInstructionPath(normalized) && !seen.has(normalized)) {
      seen.add(normalized);
      violations.push(normalized);
    }
  }
  return violations.toSorted((a, b) => a.localeCompare(b));
}

function walkForbiddenInstructionPaths(rootDir: string, relativeDir: string, found: string[]): void {
  const absoluteDir = join(rootDir, relativeDir);
  let entries: string[];
  try {
    entries = readdirSync(absoluteDir);
  } catch {
    return;
  }
  for (const entry of entries) {
    const relativePath = relativeDir.length === 0 ? entry : `${relativeDir}/${entry}`;
    const normalized = normalizeRepoPath(relativePath);
    const absolutePath = join(absoluteDir, entry);
    let stats: ReturnType<typeof statSync>;
    try {
      stats = statSync(absolutePath);
    } catch {
      continue;
    }
    if (stats.isDirectory()) {
      if (ON_DISK_WALK_SKIP_DIRS.has(entry)) {
        continue;
      }
      walkForbiddenInstructionPaths(rootDir, relativePath, found);
      continue;
    }
    if (isForbiddenInstructionPath(normalized)) {
      found.push(normalized);
    }
  }
}

export function findForbiddenInstructionFilesOnDisk(rootDir: string): string[] {
  const found: string[] = [];
  walkForbiddenInstructionPaths(rootDir, "", found);
  return found.toSorted((a, b) => a.localeCompare(b));
}

export function listGitTrackedPaths(rootDir: string): string[] {
  const output = execFileSync(gitExecutable(), ["ls-files"], {
    cwd: rootDir,
    encoding: "utf8",
  });
  return output
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function errorText(error: unknown): string {
  if (!(error instanceof Error)) return "";
  let text = error.message;
  const stderr = Reflect.get(error, "stderr");
  if (typeof stderr === "string") text += stderr;
  return text;
}

function isNotAGitRepositoryError(error: unknown): boolean {
  return errorText(error).includes("not a git repository");
}

export function resolveClaudeInstructionViolations(rootDir: string): string[] {
  try {
    return findForbiddenTrackedInstructionFiles(listGitTrackedPaths(rootDir));
  } catch (error) {
    if (!isNotAGitRepositoryError(error)) {
      throw error;
    }
    return findForbiddenInstructionFilesOnDisk(rootDir);
  }
}

export function assertNoTrackedClaudeInstructionFiles(rootDir: string): void {
  const violations = resolveClaudeInstructionViolations(rootDir);
  if (violations.length === 0) {
    return;
  }
  throw new Error(
    `Tracked Claude Code instruction file(s) are not allowed: ${violations.join(", ")}. ` +
      `Keep AGENTS.md as the only agent-instruction file (see ${ADR_REFERENCE}). ` +
      "Remove the file from the index with git rm --cached if Claude Code /init created it.",
  );
}

function repoRootFromModuleUrl(moduleUrl: string): string {
  return resolve(dirname(fileURLToPath(moduleUrl)), "..");
}

export function runNoClaudeMdCheckCli(moduleUrl: string): void {
  const rootDir = repoRootFromModuleUrl(moduleUrl);
  assertNoTrackedClaudeInstructionFiles(rootDir);
  process.stdout.write("No tracked CLAUDE.md instruction files (ADR 0002 OK).\n");
}

export function isDirectExecution(moduleUrl: string, argvEntry: string | undefined): boolean {
  if (argvEntry === undefined) return false;
  return moduleUrl === pathToFileURL(resolve(argvEntry)).href;
}

/** @returns process exit code (0 success, 1 failure). */
export function runNoClaudeMdCliEntry(moduleUrl: string): number {
  try {
    runNoClaudeMdCheckCli(moduleUrl);
    return 0;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    process.stderr.write(`${message}\n`);
    return 1;
  }
}

if (isDirectExecution(import.meta.url, process.argv[1])) {
  process.exitCode = runNoClaudeMdCliEntry(import.meta.url);
}