import { defineConfig } from "vitest/config";

export default defineConfig(({ mode }) => {
  return {
    test: {
      testTimeout: 20000,
      setupFiles: ["dotenv/config"], //this line,
    },
  };
});
