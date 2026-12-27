// Guards the published React client boundary: the server-evaluated root must not
// run client-only module code, and the client module must keep its directive.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { join, dirname } from "node:path";

const dist = join(dirname(fileURLToPath(import.meta.url)), "..", "dist");
const hookCall = /\b(createContext|useState|useContext|useId|useEffect|useLayoutEffect|useRef|useReducer|useSyncExternalStore)\(/;
const failures = [];

for (const file of ["client.js", "client.cjs"]) {
  if (!readFileSync(join(dist, file), "utf8").startsWith('"use client";')) {
    failures.push(`${file} lacks the "use client" directive`);
  }
}
for (const file of ["index.js", "index.cjs"]) {
  const match = readFileSync(join(dist, file), "utf8").match(hookCall);
  if (match) failures.push(`${file} runs client-only code (${match[1]}) on the server`);
}

const requireCjs = createRequire(import.meta.url);
const required = ["Page", "Button", "DetailPanel", "DetailPanelSearchLayout", "Combobox", "UploadButtons", "Slider"];
const esmExports = await import(join(dist, "index.js"));
const cjsExports = requireCjs(join(dist, "index.cjs"));
for (const [label, exports] of [["esm", esmExports], ["cjs", cjsExports]]) {
  for (const name of required) {
    if (!(name in exports)) failures.push(`${label} build misses export ${name}`);
  }
  if (exports.cn("p-1", "p-2") !== "p-2") failures.push(`${label} cn() does not merge classes`);
}

if (failures.length) {
  console.error(failures.map((f) => `boundary: ${f}`).join("\n"));
  process.exit(1);
}
console.log("boundary: ok");
