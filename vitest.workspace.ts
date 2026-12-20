import { defineWorkspace } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const baseTest = {
  globals: true,
  setupFiles: ['./tests/setup.ts'],
  testTimeout: 30000,
  pool: 'threads',
};

export default defineWorkspace([
  {
    // React component integration tests need a browser-like DOM (jsdom)
    plugins: [react()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    test: {
      ...baseTest,
      environment: 'jsdom',
      include: ['tests/**/*.test.tsx'],
    },
  },
  {
    // Pure unit / algorithm tests run in Node (crypto.subtle, fetch, etc.)
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    test: {
      ...baseTest,
      environment: 'node',
      include: ['tests/**/*.test.ts'],
    },
  },
]);
