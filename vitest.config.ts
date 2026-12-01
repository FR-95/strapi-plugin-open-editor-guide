import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['admin/src/**/*.test.{ts,tsx}', 'server/src/**/*.test.ts'],
    environment: 'node',
  },
});
