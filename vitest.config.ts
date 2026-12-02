import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    // Le domaine est testé sans DOM : si un test a besoin de jsdom, c'est que
    // de la logique métier a fui dans un composant.
    environment: "node",
    include: ["tests/unit/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["src/modules/**/domain/**", "src/config/**"],
      thresholds: {
        lines: 85,
        functions: 85,
        branches: 80,
      },
    },
  },
});
