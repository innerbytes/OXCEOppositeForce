import boundaries from 'eslint-plugin-boundaries';

const layerDependencies = {
  'server-application': ['server-data'],
  'server-webapi': ['server-application'],
  'server-bootstrap': ['server-application', 'server-webapi', 'server-data'],
  'server-test': [
    'server-bootstrap',
    'server-application',
    'server-webapi',
    'server-data',
  ],
};

export default [
  {
    basePath: import.meta.dirname,
    files: ['src/server/**/*.{js,jsx}'],
    plugins: { boundaries },
    settings: {
      'boundaries/root-path': import.meta.dirname,
      'boundaries/files': [
        {
          pattern: 'src/server/application/**',
          category: 'server-application',
        },
        { pattern: 'src/server/webapi/**', category: 'server-webapi' },
        {
          pattern: ['src/server/app.js', 'src/server/index.js'],
          category: 'server-bootstrap',
        },
        { pattern: 'src/server/*.test.{js,jsx}', category: 'server-test' },
        { pattern: 'src/server/data/**', category: 'server-data' },
        { pattern: 'src/server/**/*.test.{js,jsx}', category: 'unit-test' },
        { pattern: 'tests/fixtures/**', category: 'test-helper' },
      ],
    },
    rules: {
      'boundaries/dependencies': [
        'error',
        {
          default: 'disallow',
          checkUnknownLocals: true,
          checkInternals: true,
          checkAllOrigins: true,
          policies: [
            {
              allow: { to: { module: { origin: ['external', 'core'] } } },
            },
            ...Object.entries(layerDependencies).map(
              ([layer, dependencies]) => ({
                from: { file: { categories: layer } },
                allow: {
                  to: { file: { categories: [layer, ...dependencies] } },
                },
              }),
            ),
            {
              from: { file: { categories: 'unit-test' } },
              allow: { to: { file: { categories: 'test-helper' } } },
            },
            {
              from: { file: { categories: { noneOf: ['unit-test'] } } },
              disallow: {
                to: { file: { categories: ['unit-test', 'test-helper'] } },
              },
            },
            {
              disallow: {
                to: {
                  module: {
                    source: [
                      'react',
                      'react/**',
                      'react-dom',
                      'react-dom/**',
                      'zustand',
                      'zustand/**',
                    ],
                  },
                },
              },
              message: 'Server modules must not depend on frontend libraries.',
            },
            {
              from: { file: { categories: 'server-application' } },
              disallow: {
                to: {
                  module: {
                    source: [
                      'express',
                      'express/**',
                      'express-zod-api',
                      'express-zod-api/**',
                    ],
                  },
                },
              },
              message: 'Application must remain independent of HTTP.',
            },
            {
              from: {
                file: {
                  categories: {
                    anyOf: ['server-webapi'],
                    noneOf: ['unit-test'],
                  },
                },
              },
              disallow: {
                to: {
                  module: {
                    source: [
                      'node:fs',
                      'node:fs/**',
                      'fs',
                      'fs/**',
                      'yaml',
                      'yaml/**',
                    ],
                  },
                },
              },
              message: 'Web API must leave data access to Application.',
            },
          ],
        },
      ],
    },
  },
  {
    basePath: import.meta.dirname,
    files: ['src/server/**/*.{js,jsx}'],
    ignores: ['**/*.test.{js,jsx}'],
    rules: { 'boundaries/no-unknown-files': 'error' },
  },
];
