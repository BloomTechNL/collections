import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import tseslint from 'typescript-eslint';

export default defineConfig({
  files: ['src/**/*.ts'],
  extends: [js.configs.recommended, tseslint.configs.strictTypeChecked],
  languageOptions: {
    parserOptions: {
      projectService: true,
      tsconfigRootDir: import.meta.dirname,
    },
  },
  rules: {
    // Async methods without await are intentional: they implement async interfaces.
    '@typescript-eslint/require-await': 'off',
    '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    // `this: void` marks static factories as safe to pass unbound, as in `lists.map(KeySet.from)`.
    '@typescript-eslint/no-invalid-void-type': [
      'error',
      { allowAsThisParameter: true },
    ],
  },
});
