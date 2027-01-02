import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Explicit include so a CI-sparse checkout under `reusables-pm/` (org node-npm-quality.yml)
    // is not picked up by Vitest.
    include: ["src/**/*.test.ts", "scripts/**/*.test.ts"],
    exclude: ["**/node_modules/**", "**/dist/**", "e2e/**"],
    globalSetup: ["./vitest-global-setup.ts"],
    setupFiles: ["./vitest.setup.ts"],
    env: {
      TZ: process.env.TZ ?? "UTC",
    },
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html", "lcov"],
      include: ["src/**/*.ts"],
      exclude: [
        "src/**/*.test.ts",
        "src/**/*.spec.ts",
        "src/**/parity-fixture.ts",
      ],
      thresholds: { branches: 80, functions: 80, lines: 80, statements: 80 }
    }
  }
});
