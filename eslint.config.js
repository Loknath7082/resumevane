import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import { parseForESLint } from 'astro-eslint-parser';

export default tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.astro'],
    languageOptions: {
      parser: { parseForESLint },
      parserOptions: {
        extraFileExtensions: ['.astro'],
      },
      globals: {
        Astro: 'readonly',
      },
    },
    rules: {
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    ignores: ['dist/', 'node_modules/', '.astro/', '*.config.*', 'scripts/'],
  }
);