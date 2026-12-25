// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    // The Edge Function entry point is Deno code, checked with `deno check`.
    ignores: ['dist/*', '.venv/*', '.github/*', 'supabase/functions/*/index.ts'],
  },
]);
