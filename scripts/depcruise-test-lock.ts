import { closeSync, existsSync, mkdirSync, openSync, unlinkSync } from "node:fs";
import { constants } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const lockPath = join(repoRoot, ".cache", "depcruise-test.lock");

function ensureLockParent(): void {
  mkdirSync(dirname(lockPath), { recursive: true });
}

async function acquireDepcruiseTestLockAsync(): Promise<void> {
  ensureLockParent();
  try {
    const fd = openSync(lockPath, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL);
    closeSync(fd);
  } catch (error: unknown) {
    if (!isEexist(error)) {
      throw error;
    }
    await new Promise<void>((resolve) => {
      setTimeout(resolve, 25);
    });
    await acquireDepcruiseTestLockAsync();
  }
}

function releaseDepcruiseTestLock(): void {
  if (existsSync(lockPath)) {
    unlinkSync(lockPath);
  }
}

function isEexist(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "EEXIST"
  );
}

export async function withDepcruiseTestLock<T>(run: () => Promise<T>): Promise<T> {
  await acquireDepcruiseTestLockAsync();
  try {
    return await run();
  } finally {
    releaseDepcruiseTestLock();
  }
}

export function withDepcruiseTestLockSync<T>(run: () => T): T {
  ensureLockParent();
  while (true) {
    try {
      const fd = openSync(lockPath, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL);
      closeSync(fd);
      break;
    } catch (error: unknown) {
      if (!isEexist(error)) {
        throw error;
      }
    }
  }
  try {
    return run();
  } finally {
    releaseDepcruiseTestLock();
  }
}