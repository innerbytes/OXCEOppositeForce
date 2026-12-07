import boundaries from 'eslint-plugin-boundaries';

const layerDependencies = {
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

export default [
  {
    basePath: import.meta.dirname,
    files: ['src/**/*.{js,jsx}'],
    ignores: ['src/server/**'],
    plugins: { boundaries },
    settings: {
      'boundaries/root-path': import.meta.dirname,
      'boundaries/files': [
        { pattern: 'src/domain/**', category: 'frontend-domain' },
        { pattern: 'src/application/**', category: 'frontend-application' },
        {
          pattern: 'src/infrastructure/**',
          category: 'frontend-infrastructure',
        },
        { pattern: 'src/state/**', category: 'frontend-state' },
        { pattern: 'src/components/**', category: 'frontend-components' },
        {
          pattern: ['src/main.js', 'src/main.test.{js,jsx}'],
          category: 'frontend-bootstrap',
        },
        { pattern: 'src/components/**/*.scss', category: 'style' },
        { pattern: 'src/**/*.test.{js,jsx}', category: 'unit-test' },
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
              disallow: { to: { file: { path: 'src/server/**' } } },
              message: 'Frontend modules must not depend on server files.',
            },
          ],
        },
      ],
    },
  },
  {
    basePath: import.meta.dirname,
    files: ['src/**/*.{js,jsx}'],
    ignores: ['src/server/**', '**/*.test.{js,jsx}'],
    rules: { 'boundaries/no-unknown-files': 'error' },
  },
];
