import js from '@eslint/js';
import astro from 'eslint-plugin-astro';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import ts from 'typescript-eslint';

export default defineConfig(
  globalIgnores(['.astro/', '.cloudflare/', '.tmp/', 'dist/', 'playwright-report/', 'test-results/']),
  js.configs.recommended,
  ts.configs.recommended,
  astro.configs.recommended,
  { files: ['scripts/**', 'tests/**/*.mjs', 'offline/launcher/**', 'docs/**/*.mjs'], languageOptions: { globals: globals.node } },
  // src/env.d.ts says what these are.
  { files: ['src/**'], languageOptions: { globals: { SITE_BUILD: 'readonly', TURNSTILE_SITE_KEY: 'readonly', SHARING_PICTURE: 'readonly', VIDEOS: 'readonly' } } },
);
