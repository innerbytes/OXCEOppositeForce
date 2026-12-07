export const serverLayerDependencies = {
  'server-application': ['server-data'],
  'server-webapi': ['server-application'],
  'server-bootstrap': ['server-application', 'server-webapi', 'server-data'],
};

export const serverBoundaryFiles = [
  { pattern: 'src/server/application/**', category: 'server-application' },
  { pattern: 'src/server/webapi/**', category: 'server-webapi' },
  {
    pattern: ['src/server/*.js', 'src/server/*.test.jsx'],
    category: 'server-bootstrap',
  },
  { pattern: 'src/server/data/**', category: 'server-data' },
];

export const serverBoundaryPolicies = [
  {
    from: {
      file: {
        categories: ['server-application', 'server-webapi', 'server-bootstrap'],
      },
    },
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
    message:
      'Server modules must not depend on frontend libraries. See src/server/architecture.md.',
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
      dependency: { nodeKind: ['require', 'dynamic-import'] },
    },
    message:
      'Application must remain independent of HTTP. See src/server/architecture.md.',
  },
  {
    from: {
      file: { categories: { anyOf: ['server-webapi'], noneOf: ['unit-test'] } },
    },
    disallow: {
      to: {
        module: {
          source: ['node:fs', 'node:fs/**', 'fs', 'fs/**', 'yaml', 'yaml/**'],
        },
      },
      dependency: { nodeKind: ['require', 'dynamic-import'] },
    },
    message:
      'Web API must leave data access to Application. See src/server/architecture.md.',
  },
];

export default [
  {
    files: ['src/server/application/**/*.{js,jsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            {
              name: 'express',
              message: 'Application must remain independent of HTTP.',
            },
            {
              name: 'express-zod-api',
              message: 'Application must remain independent of HTTP.',
            },
          ],
          patterns: ['express/**', 'express-zod-api/**'],
        },
      ],
    },
  },
  {
    files: ['src/server/webapi/**/*.{js,jsx}'],
    ignores: ['**/*.test.{js,jsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: ['node:fs', 'fs', 'yaml'],
          patterns: ['node:fs/**', 'fs/**', 'yaml/**'],
        },
      ],
    },
  },
];
