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
  { files: ['scripts/**'], languageOptions: { globals: globals.node } },
);
