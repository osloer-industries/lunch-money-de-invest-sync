import { resolve } from "node:path";
import { parseArgs } from "node:util";
import { pathToFileURL } from "node:url";

import { runNpm } from "./run-npm.js";

const ESLINT_SONAR_PREFIX = "tools/eslint-sonar";

export interface RunCiNpmWorkspaceOptions {
  runInstall?: typeof runNpm;
  installEslintSonar?: boolean;
  skipRootCi?: boolean;
}

export function runCiNpmWorkspace(options: RunCiNpmWorkspaceOptions = {}): void {
  const runInstall = options.runInstall ?? runNpm;
  const installEslintSonar = options.installEslintSonar ?? false;
  const skipRootCi = options.skipRootCi ?? false;

  if (!skipRootCi) {
    runInstall(["ci", "--ignore-scripts"], { stdio: "inherit" });
  }
  if (installEslintSonar) {
    runInstall(["ci", "--ignore-scripts", "--prefix", ESLINT_SONAR_PREFIX], { stdio: "inherit" });
  }
}

function isDirectExecution(moduleUrl: string, argvEntry: string | undefined): boolean {
  if (argvEntry === undefined) {
    return false;
  }
  return moduleUrl === pathToFileURL(resolve(argvEntry)).href;
}

if (isDirectExecution(import.meta.url, process.argv[1])) {
  const { values } = parseArgs({
    options: {
      "install-eslint-sonar": { type: "boolean", default: false },
      "skip-root-ci": { type: "boolean", default: false },
    },
  });
  runCiNpmWorkspace({
    installEslintSonar: values["install-eslint-sonar"],
    skipRootCi: values["skip-root-ci"],
  });
}