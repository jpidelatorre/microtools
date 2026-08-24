import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'jsdom',
    maxWorkers: 2,
    setupFiles: ['/home/jp/projects/microtools/test-setup.ts'],
  },
});
