// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    // Metro resolves static image assets at bundle time; the ESLint import
    // resolver does not know those extensions, so treat them as valid modules.
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      'import/no-unresolved': [
        'error',
        { ignore: ['\\.(png|jpg|jpeg|gif|webp|svg)$'] },
      ],
    },
  },
]);
