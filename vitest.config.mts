import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],
  base: "/personal-ai-dashboard/",
  test: {
    environment: "node",
    globals: true,
    pool: "vmThreads",
    setupFiles: [],
    // Exclude the eval script from the main suite — run it with npm run eval:ai
    exclude: ["**/node_modules/**", "src/eval/**"],
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
});
