import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    exclude: ["**/node_modules/**", "**/dist/**", "e2e/**"],
    globalSetup: ["./vitest-global-setup.ts"],
    setupFiles: ["./vitest.setup.ts"],
  /**
   * gate-self depcruise probes use transient dirs under src/; parallel test files can
   * race dependency-cruiser when lint:deps cruises the full src tree.
   */
    fileParallelism: process.env.CI !== "true",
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
