import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['dist/', '.preview/', 'node_modules/', 'playwright-report/', 'test-results/'] },
  js.configs.recommended,
  {
    files: ['src/**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: globals.browser,
    },
  },
  {
    files: ['*.js', 'tests/**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      // в tests код внутри page.evaluate() выполняется в браузере
      globals: { ...globals.node, ...globals.browser },
    },
  },
];
