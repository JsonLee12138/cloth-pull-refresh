import { defineConfig } from "vite-plus";

export default defineConfig({
  pack: {
    entry: ["src/index.ts"],
    loader: {
      ".webp": "dataurl",
    },
    deps: {
      neverBundle: ["react", "react-dom", "react/jsx-runtime", "@rive-app/canvas"],
      resolveDepSubpath: true,
    },
    dts: true,
    exports: true,
  },
});
