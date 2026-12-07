import boundaries from 'eslint-plugin-boundaries';
import {
  serverLayerDependencies,
  serverBoundaryFiles,
  serverBoundaryPolicies,
} from './eslint.boundaries.server.js';

const frontendLayerDependencies = {
  'frontend-domain': [],
  'frontend-application': ['frontend-domain'],
  'frontend-infrastructure': [],
  'frontend-state': ['frontend-application'],
  'frontend-components': ['frontend-state'],
  'frontend-bootstrap': [
    'frontend-domain',
    'frontend-application',
    'frontend-infrastructure',
    'frontend-state',
    'frontend-components',
  ],
};

const boundaryFiles = [
  { pattern: 'src/domain/**', category: 'frontend-domain' },
  { pattern: 'src/application/**', category: 'frontend-application' },
  { pattern: 'src/infrastructure/**', category: 'frontend-infrastructure' },
  { pattern: 'src/state/**', category: 'frontend-state' },
  { pattern: 'src/components/**', category: 'frontend-components' },
  {
    pattern: ['src/main.js', 'src/main.test.{js,jsx}'],
    category: 'frontend-bootstrap',
  },
  ...serverBoundaryFiles,
  { pattern: 'src/**/*.test.{js,jsx}', category: 'unit-test' },
  { pattern: 'tests/fixtures/**', category: 'test-helper' },
  {
    pattern: 'tests/{integration,browser,e2e}/**',
    category: 'cross-layer-test',
  },
  {
    pattern: ['scripts/**', '*.config.js', 'eslint.boundaries.*.js'],
    category: 'tooling',
  },
  { pattern: 'src/components/**/*.scss', category: 'style' },
];

export default [
  {
    files: ['**/*.{js,jsx}'],
    plugins: { boundaries },
    settings: {
      'boundaries/root-path': import.meta.dirname,
      'boundaries/files': boundaryFiles,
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
            ...Object.entries({
              ...frontendLayerDependencies,
              ...serverLayerDependencies,
            }).map(([layer, dependencies]) => ({
              from: { file: { categories: layer } },
              allow: {
                to: { file: { categories: [layer, ...dependencies] } },
              },
            })),
            {
              from: { file: { categories: 'unit-test' } },
              allow: { to: { file: { categories: 'test-helper' } } },
            },
            {
              from: {
                file: {
                  categories: ['cross-layer-test', 'test-helper', 'tooling'],
                },
              },
              allow: { to: { module: { origin: 'local' } } },
            },
            {
              from: {
                file: {
                  categories: {
                    noneOf: [
                      'unit-test',
                      'cross-layer-test',
                      'test-helper',
                      'tooling',
                    ],
                  },
                },
              },
              disallow: {
                to: {
                  file: {
                    categories: [
                      'unit-test',
                      'cross-layer-test',
                      'test-helper',
                      'tooling',
                    ],
                  },
                },
              },
            },
            ...serverBoundaryPolicies,
          ],
        },
      ],
    },
  },
  {
    files: ['src/**/*.{js,jsx}'],
    ignores: ['**/*.test.{js,jsx}'],
    rules: { 'boundaries/no-unknown-files': 'error' },
  },
];
