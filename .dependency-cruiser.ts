// Module graph gate — default TypeScript parser on TypeScript >=7.1 (AGENTS.md architecture).
import type { IConfiguration } from "dependency-cruiser";

const config: IConfiguration = {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      comment:
        "Break the import cycle by extracting shared types or depending inward; see AGENTS.md architecture.",
      from: {},
      to: { circular: true },
    },
    {
      name: "src-not-scripts",
      severity: "error",
      comment:
        "Application code under src/ must not import scripts/; use public src APIs or move shared code into src/. See AGENTS.md.",
      from: { path: "^src" },
      to: { path: "^scripts" },
    },
    {
      name: "not-to-unresolvable",
      severity: "error",
      comment:
        "Fix the import path or add the dependency; unresolvable edges hide broken builds. See AGENTS.md.",
      from: {},
      to: { couldNotResolve: true },
    },
    {
      name: "src-not-to-dev-dep",
      severity: "error",
      comment:
        "Move the package to dependencies when src/ needs it at runtime. See AGENTS.md.",
      from: { path: "^src", pathNot: ["\\.test\\.ts$", "^src/test-support/"] },
      to: { dependencyTypes: ["npm-dev", "npm-no-pkg", "npm-unknown"] },
    },
    {
      name: "no-orphans",
      severity: "warn",
      comment:
        "Remove unused modules or wire them into the graph from an entrypoint or test. See AGENTS.md.",
      from: { orphan: true, pathNot: ["\\.test\\.ts$", "\\.d\\.m?ts$"] },
      to: {},
    },
  ],
  options: {
    tsPreCompilationDeps: true,
    exclude: {
      path: "^(src|scripts|tools)/.*\\.d\\.m?ts$",
    },
    tsConfig: { fileName: "tsconfig.json" },
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default"],
    },
    doNotFollow: { path: "node_modules" },
  },
};

export default config;