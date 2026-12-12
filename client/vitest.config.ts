import { defineConfig } from 'vitest/config';

// Unit tests for framework-free client logic only (no DOM, no React).
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
});
