import { defineConfig } from 'astro/config';

export default defineConfig({
  // Configuration is handled via wrangler.jsonc for Cloudflare Workers
  // This file exists for type-checking compatibility
  // Observability configuration for Tail Workers
  observability: {
    enabled: true,
  },
});