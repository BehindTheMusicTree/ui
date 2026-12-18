import { defineConfig, type Options } from "tsup";

// The root build references the client module by its output path, so the directive
// stays in its own file instead of being bundled into the neutral root.
const clientModule = (format: "esm" | "cjs") => ({
  name: "client-module",
  setup(build: { onResolve: Function }) {
    build.onResolve({ filter: /^\.\/client\.js$/ }, () => ({
      path: format === "esm" ? "./client.js" : "./client.cjs",
      external: true,
    }));
  },
});

const shared: Partial<Options> = {
  format: ["esm", "cjs"],
  sourcemap: true,
  clean: false,
  external: ["react", "react-dom"],
};

export default defineConfig([
  { ...shared, format: ["esm"], entry: { index: "src/index.ts" }, dts: true, esbuildPlugins: [clientModule("esm")] },
  { ...shared, format: ["cjs"], entry: { index: "src/index.ts" }, esbuildPlugins: [clientModule("cjs")] },
  {
    ...shared,
    entry: { client: "src/client.ts" },
    dts: true,
    banner: { js: '"use client";' },
  },
]);
