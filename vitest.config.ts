import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [react(), tsconfigPaths()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/tests/setup.ts"],
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      include: ["src/lib/**", "src/app/api/**"],
      exclude: ["src/lib/prisma.ts", "src/lib/firebase.ts", "src/lib/firebase-admin.ts"],
    },
    env: {
      NODE_ENV: "test",
      AUTH_URL: "http://localhost:3000",
      AUTH_SECRET: "test-secret-at-least-32-characters-long",
    },
  },
});
