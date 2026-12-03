import { ensureEslintSonarjsDependencies } from "./scripts/lint-sonarjs.js";

export default function vitestGlobalSetup(): void {
  ensureEslintSonarjsDependencies();
}