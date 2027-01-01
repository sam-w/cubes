import { defineConfig } from "vitest/config";

export default defineConfig({
  build: {
    rolldownOptions: {
      // The theme preview is built too: the browser tests snapshot it from the production build.
      input: { main: "index.html", themePreview: "theme-preview.html" },
    },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    // Custom matchers, one file per area. Each also declares its matcher types.
    setupFiles: [
      "src/test/matchers/clicks.ts",
      "src/test/matchers/input.ts",
      "src/test/matchers/interaction.ts",
      "src/test/matchers/links.ts",
      "src/test/matchers/occlusion.ts",
      "src/test/matchers/rails.ts",
      "src/test/matchers/rays.ts",
      "src/test/matchers/slots.ts",
      "src/test/matchers/storage.ts",
      "src/test/matchers/surface.ts",
      "src/test/matchers/world.ts",
    ],
  },
});
