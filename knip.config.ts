import type { KnipConfig } from "knip";

const config: KnipConfig = {
  "dependency-cruiser": true,
  workspaces: {
    ".": {
      ignoreExportsUsedInFile: true,
      entry: [
        "src/categories.ts",
        "src/doctor.ts",
        "src/setup.ts",
        "src/sync.ts",
        "src/**/*.test.ts",
        "e2e/**/*.ts",
        "scripts/**/*.ts",
        "vitest-global-setup.ts",
        "tools/oxlint-plugin-osloer.ts",
      ],
      project: ["src/**/*.ts", "scripts/**/*.ts", "tools/**/*.ts", "e2e/**/*.ts"],
    },
    "tools/eslint-sonar": {
      entry: ["eslint.config.js"],
      project: ["**/*.{js,mjs}"],
      ignoreDependencies: ["@eslint/js"],
    },
  },
};

export default config;