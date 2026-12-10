/**
 * Vitest config for the AI eval script.
 * Runs only src/eval/*.eval.ts; excluded from the main test suite.
 */
import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";
import path from "path";

export default defineConfig(({ mode }) => {
  // Load all variables from .env (empty prefix = no VITE_ filter)
  const env = loadEnv(mode ?? "test", process.cwd(), "");
  return {
    test: {
      environment: "node",
      globals: true,
      pool: "vmThreads",
      include: ["src/eval/**/*.eval.ts"],
      env,
      // No timeout here — individual tests set their own generous limits.
    },
    resolve: {
      alias: {
        "@": path.resolve(import.meta.dirname, "./src"),
      },
    },
  };
});
