// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': ['error', {
        paths: [{ name: 'react-native', importNames: ['Alert'], message: "Use showDialog from '@/shared/lib/dialog', which follows the app's design." }],
      }],
    },
  },
  {
    files: ['src/**/*.tsx'],
    rules: {
      'no-restricted-syntax': ['error', {
        selector: "JSXAttribute[name.name='style'] > JSXExpressionContainer > ArrowFunctionExpression",
        message: 'NativeWind drops function styles on iOS and Android, so the element shows unstyled. Track the pressed state instead.',
      }],
    },
  },
]);
