import * as pty from "node-pty";
import { stripAnsi } from "./ansi.js";

export interface PtyRunOptions {
  readonly cwd: string;
  readonly env: NodeJS.ProcessEnv;
  readonly cols?: number;
  readonly rows?: number;
}

export interface PtyRunResult {
  readonly exitCode: number;
  readonly output: string;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function pollUntil(
  condition: () => boolean,
  timeoutMs: number,
  deadlineMessage: () => string,
): Promise<void> {
  const started = Date.now();
  const tick = async (): Promise<void> => {
    if (condition()) {
      return;
    }
    if (Date.now() - started >= timeoutMs) {
      throw new Error(deadlineMessage());
    }
    await delay(50);
    await tick();
  };
  await tick();
}

export class PtySession {
  private readonly rawChunks: string[] = [];
  private readonly proc: pty.IPty;
  private exitCode: number | null = null;
  private settled = false;

  private constructor(proc: pty.IPty) {
    this.proc = proc;
    proc.onData((data) => {
      this.rawChunks.push(data);
    });
    proc.onExit(({ exitCode }) => {
      this.exitCode = exitCode;
      this.settled = true;
    });
  }

  static start(command: string, args: readonly string[], options: PtyRunOptions): PtySession {
    const proc = pty.spawn(command, [...args], {
      name: "xterm-color",
      cols: options.cols ?? 120,
      rows: options.rows ?? 40,
      cwd: options.cwd,
      env: { ...options.env, TERM: "xterm-color" } as { [key: string]: string },
    });
    return new PtySession(proc);
  }

  get text(): string {
    return stripAnsi(this.rawChunks.join(""));
  }

  write(input: string): void {
    this.proc.write(input);
  }

  sendEnter(): void {
    this.write("\r");
  }

  sendLine(line: string): void {
    this.write(`${line}\r`);
  }

  sendYes(): void {
    this.write("y\r");
  }

  sendNo(): void {
    this.write("n\r");
  }

  /**
   * Waits until an inquirer input prompt is on screen, then submits Enter.
   * Prefer the prompt question line (not instruction text printed just before it).
   */
  async submitEnterPrompt(pattern: RegExp, timeoutMs: number): Promise<void> {
    await this.waitFor(pattern, timeoutMs);
    await delay(150);
    this.sendEnter();
  }

  /** Choose "Edit (add or change brokers)" on the saved-profiles step. */
  async chooseEditSavedProfiles(timeoutMs = 90_000): Promise<void> {
    await this.waitFor(/Broker profiles are already saved/, timeoutMs);
    this.write("\x1b[B");
    this.sendEnter();
  }

  async declineOptionalConfirm(pattern: RegExp, timeoutMs: number): Promise<void> {
    try {
      await this.waitFor(pattern, timeoutMs);
      this.sendNo();
    } catch {
      // Prompt omitted for this profile or broker.
    }
  }

  /** Decline optional balance-tracking account prompts (default Yes). */
  async declineBalanceTrackingPrompts(): Promise<void> {
    await this.declineOptionalConfirm(/Track portfolio market value/, 15_000);
    await this.declineOptionalConfirm(/Track your Scalable overnight/, 15_000);
  }

  /** Waits for an inquirer yes/no prompt defaulting to No, then answers Yes. */
  async confirmYes(timeoutMs = 60_000): Promise<void> {
    await this.waitFor(/overwrite\? \(y\/N\)/, timeoutMs);
    await delay(150);
    this.write("y");
    await delay(50);
    this.sendEnter();
  }

  async waitFor(pattern: RegExp, timeoutMs: number): Promise<void> {
    const mismatchMessage = () =>
      `Timed out after ${timeoutMs}ms waiting for ${pattern.toString()} in PTY output:\n${this.text.slice(-4000)}`;
    await pollUntil(
      () => pattern.test(this.text) || this.settled,
      timeoutMs,
      mismatchMessage,
    );
    if (!pattern.test(this.text)) {
      throw new Error(mismatchMessage());
    }
  }

  async finish(timeoutMs: number): Promise<PtyRunResult> {
    await pollUntil(
      () => this.settled,
      timeoutMs,
      () => `Timed out after ${timeoutMs}ms waiting for PTY process to exit`,
    );
    if (!this.settled) {
      this.proc.kill();
    }
    return { exitCode: this.exitCode ?? 1, output: this.text };
  }
}

export function npmCliArgs(script: string, extraArgs: readonly string[] = []): string[] {
  return ["run", script, "--", ...extraArgs];
}