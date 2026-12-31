import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    // Only lint TypeScript/TSX as package.json intends (--ext ts,tsx).
    // .astro files are intentionally not linted here (Astro has its own tooling).
    files: ['**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    ignores: ['dist/', 'node_modules/', '.astro/', '*.astro', '*.config.*', 'scripts/'],
  }
);