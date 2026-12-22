import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "happy-dom",
    globals: false,
    setupFiles: ["./vitest.setup.ts"],
    coverage: {
      include: ["src/**/*.{ts,tsx}"],
      // Repository-relative paths, so coverage.yml cannot confuse them with apps/playground/src.
      reporter: ["text-summary", ["lcov", { projectRoot: "../.." }]],
    },
  },
});
