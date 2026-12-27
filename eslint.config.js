// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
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
