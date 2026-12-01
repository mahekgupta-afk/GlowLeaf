import { defineConfig } from "vitest/config";
import path from "node:path";
// Live eval against Gemini. Run: pnpm eval   (needs GEMINI_API_KEY and GEMINI_MODEL in .env.local)
export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src"), "server-only": path.resolve(import.meta.dirname, "tests/stubs/server-only.ts") } },
  test: { include: ["tests/eval/*.eval.ts"], testTimeout: 60000, fileParallelism: false },
});
