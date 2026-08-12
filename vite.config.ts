/// <reference types="vitest" />
import { defineConfig } from 'vite';
import path from 'path';

export default defineConfig({
  root: '.',
  publicDir: 'apps/web-app/public',
  resolve: {
    alias: {
      '@microtools/plugin-sdk': path.resolve(__dirname, 'libs/plugin-sdk/src/index.ts'),
      '@microtools/core': path.resolve(__dirname, 'libs/core/src/index.ts'),
      '@microtools/ui': path.resolve(__dirname, 'libs/ui/src/index.ts'),
      '@microtools/tools/text': path.resolve(__dirname, 'libs/tools/text/src/index.ts')
    }
  },
  server: {
    port: 4200
  },
  test: {
    globals: true,
    environment: 'node',
    include: ['libs/**/*.spec.ts']
  }
});
