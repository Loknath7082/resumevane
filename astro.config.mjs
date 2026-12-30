import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import tailwind from '@tailwindcss/vite';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  site: 'https://resumevane.dev',
  prefetch: { defaultStrategy: 'hover' },
  adapter: cloudflare({
    prerenderEnvironment: 'node',
  }),
  integrations: [react(), sitemap()],
  vite: {
    plugins: [tailwind()],
    optimizeDeps: {
      include: ['mammoth/mammoth.browser.js'],
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
  },
});
