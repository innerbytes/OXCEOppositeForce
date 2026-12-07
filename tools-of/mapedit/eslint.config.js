import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import prettier from 'eslint-config-prettier';

const restrictLayers = (files, layers) => ({
  files,
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: layers.map((layer) => ({
          group: [`**/${layer}/**`],
          message: `This layer must not import ${layer}. See architecture.md.`,
        })),
      },
    ],
  },
});

export default [
  {
    ignores: [
      'node_modules/**',
      'dist/**',
      'coverage/**',
      'artifacts/**',
      'test-results/**',
      '.vitest/**',
      '.playwright-mcp/**',
    ],
  },
  js.configs.recommended,
  {
    files: ['**/*.{js,jsx}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: { ...globals.browser, ...globals.node },
    },
    rules: {
      'no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^[A-Z]' },
      ],
    },
  },
  {
    files: ['src/components/**/*.{js,jsx}', 'src/main.js'],
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': [
        'warn',
        { allowConstantExport: true },
      ],
    },
  },
  restrictLayers(
    ['src/domain/**'],
    ['application', 'state', 'components', 'infrastructure', 'server'],
  ),
  restrictLayers(
    ['src/application/**'],
    ['state', 'components', 'infrastructure', 'server'],
  ),
  restrictLayers(
    ['src/infrastructure/**'],
    ['domain', 'application', 'state', 'components', 'server'],
  ),
  restrictLayers(
    ['src/state/**'],
    ['domain', 'components', 'infrastructure', 'server'],
  ),
  restrictLayers(
    ['src/components/**'],
    ['domain', 'application', 'infrastructure', 'server'],
  ),
  restrictLayers(
    ['src/server/**'],
    ['domain', 'application', 'state', 'components', 'infrastructure'],
  ),
  prettier,
];
