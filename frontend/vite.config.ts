import { defineConfig } from "vite";

// Builds the panel and the icon set as ES modules served by the integration.
export default defineConfig({
  build: {
    lib: {
      entry: {
        "appel-maison-panel": "src/appel-maison-panel.ts",
        "appel-maison-icons": "src/appel-maison-icons.ts",
      },
      formats: ["es"],
      fileName: (_format, entryName) => `${entryName}.js`,
    },
    outDir: "../custom_components/appel_maison/frontend",
    emptyOutDir: true,
    target: "es2022",
    minify: true,
    sourcemap: false,
  },
});
