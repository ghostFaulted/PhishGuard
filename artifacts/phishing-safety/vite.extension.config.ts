import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const extensionRoot = path.resolve(import.meta.dirname, "../../extension");
const analyzerEntry = fileURLToPath(
  new URL("../../extension/src/analyzer-entry.ts", import.meta.url),
);

export default defineConfig({
  configFile: false,
  root: extensionRoot,
  build: {
    target: "chrome120",
    outDir: path.join(extensionRoot, ".build"),
    emptyOutDir: true,
    minify: true,
    lib: {
      entry: analyzerEntry,
      name: "PhishGuardEngine",
      formats: ["iife"],
      fileName: () => "analyzer.js",
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
});
