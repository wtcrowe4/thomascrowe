// ESLint flat config. Next 16 removed `next lint`, so ESLint runs directly.
// core-web-vitals = Next + React + react-hooks + jsx-a11y rules (perf-relevant ones as errors).
// typescript = typescript-eslint's recommended rules, wired up by Next.
import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // `_name` = deliberately unused (stub components keep the upstream props contract).
      "@typescript-eslint/no-unused-vars": [
        "warn",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
      ],
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Vendored from the sawgrass_17 repo by scripts/sync-sawgrass.sh ("do not hand-edit").
    // Lint them upstream; fixes made here are overwritten on the next sync.
    // Portfolio-owned files (SawgrassStage, Sawgrass17Embed, overrides/) are still linted.
    "components/sawgrass17/Sawgrass17.tsx",
    "components/sawgrass17/parts/**",
    "lib/golf/**",
    "data/sawgrass17-real-shots-2025.ts",
  ]),
]);
