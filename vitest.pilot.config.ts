import { defineConfig } from "vitest/config";

// Local-only pilot of the approved local model (D-32): the standalone
// evaluation and the integrated application run. Both need the pinned
// runtime and weights under .local/, so neither `npm test` nor CI runs them.
// Select one with `npm run pilot:eval -- standalone` or `-- integrated`.
export default defineConfig({
  test: {
    include: ["tests/pilot/**/*.pilot.ts"],
    testTimeout: 1_800_000,
    hookTimeout: 120_000,
    fileParallelism: false,
  },
});
