import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import prettier from 'eslint-config-prettier';
import stylistic from '@stylistic/eslint-plugin';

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

const restrictServerLayers = (
  files,
  parentDepth,
  paths = [],
  patterns = [],
) => ({
  files,
  rules: {
    'no-restricted-imports': [
      'error',
      {
        paths,
        patterns: [
          {
            regex: `^(?:\\.\\./){${parentDepth},}(?:domain|application|state|components|infrastructure)(?:/|$)`,
            message:
              'Server modules must not import frontend layers. See architecture.md.',
          },
          ...patterns,
        ],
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
  restrictServerLayers(['src/server/*.js'], 1),
  restrictServerLayers(
    ['src/server/application/*.js'],
    2,
    [
      {
        name: 'express',
        message: 'Application must remain independent of HTTP.',
      },
    ],
    [
      {
        group: ['../webapi/**', '../app.js', '../index.js'],
        message: 'Application must not import Web API or bootstrap.',
      },
    ],
  ),
  {
    ...restrictServerLayers(
      ['src/server/webapi/*.js'],
      2,
      ['node:fs', 'node:fs/promises', 'fs', 'fs/promises', 'yaml'],
      [
        {
          group: [
            '../application/**',
            '../data/**',
            '../app.js',
            '../index.js',
          ],
          message:
            'Controllers call supplied services; bootstrap wires the layers.',
        },
      ],
    ),
    ignores: ['**/*.test.js'],
  },
  restrictServerLayers(['src/server/webapi/*.test.js'], 2),
  prettier,
  {
    files: ['**/*.{js,jsx}'],
    plugins: { '@stylistic': stylistic },
    rules: {
      curly: ['error', 'all'],
      '@stylistic/padding-line-between-statements': [
        'error',
        { blankLine: 'always', prev: 'block-like', next: '*' },
        { blankLine: 'always', prev: '*', next: 'return' },
      ],
    },
  },
];
