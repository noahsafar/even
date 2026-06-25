import { defineConfig } from 'vitest/config';

// Tests cover src/core only: pure TypeScript with no React Native/Expo
// imports, so vitest runs it directly in Node with zero RN tooling.
export default defineConfig({
  test: {
    include: ['src/core/**/__tests__/**/*.test.ts'],
    environment: 'node',
  },
});
