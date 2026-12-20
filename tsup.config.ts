import { defineConfig } from "tsup"

export default defineConfig({
  // Keep MathJax in a separate chunk so other renderers can tree-shake it.
  entry: ["lib/index.ts", "lib/datasheet/equation.ts"],
  splitting: true,
  format: ["esm"],
  sourcemap: true,
  external: ["tscircuit"],
  dts: true,
})
