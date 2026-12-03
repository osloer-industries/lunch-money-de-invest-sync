import { spawnSync } from "node:child_process";

export function runNpm(args: readonly string[], options: { cwd?: string; stdio?: "inherit" | "pipe" } = {}): void {
  const result = spawnSync("npm", [...args], {
    cwd: options.cwd,
    stdio: options.stdio ?? "inherit",
    env: process.env,
  });
  if (result.status !== 0) {
    throw new Error(`npm ${args.join(" ")} failed with status ${result.status ?? 1}`);
  }
}