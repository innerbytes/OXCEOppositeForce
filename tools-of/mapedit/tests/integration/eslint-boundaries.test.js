import { expect, it } from 'vitest';
import { ESLint } from 'eslint';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('../../', import.meta.url));
const eslint = new ESLint({ cwd: projectRoot });
const layers = [
  {
    name: 'domain',
    source: 'src/domain/boundaryProbe.js',
    target: 'src/domain/map.js',
    allows: ['domain'],
  },
  {
    name: 'application',
    source: 'src/application/boundaryProbe.js',
    target: 'src/application/editor.js',
    allows: ['application', 'domain'],
  },
  {
    name: 'infrastructure',
    source: 'src/infrastructure/boundaryProbe.js',
    target: 'src/infrastructure/repository.js',
    allows: ['infrastructure'],
  },
  {
    name: 'state',
    source: 'src/state/boundaryProbe.js',
    target: 'src/state/editor.js',
    allows: ['state', 'application'],
  },
  {
    name: 'components',
    source: 'src/components/BoundaryProbe.jsx',
    target: 'src/components/App.jsx',
    allows: ['components', 'state'],
  },
  {
    name: 'frontend-bootstrap',
    source: 'src/main.js',
    target: 'src/main.js',
    allows: [
      'frontend-bootstrap',
      'domain',
      'application',
      'infrastructure',
      'state',
      'components',
    ],
  },
  {
    name: 'server-application',
    source: 'src/server/application/boundaryProbe.js',
    target: 'src/server/application/gameDataService.js',
    allows: ['server-application', 'server-data'],
  },
  {
    name: 'webapi',
    source: 'src/server/webapi/boundaryProbe.js',
    target: 'src/server/webapi/gameController.js',
    allows: ['webapi', 'server-application'],
  },
  {
    name: 'server-bootstrap',
    source: 'src/server/boundaryProbe.js',
    target: 'src/server/app.js',
    allows: ['server-bootstrap', 'server-application', 'webapi', 'server-data'],
  },
];
const targets = [
  ...layers,
  { name: 'server-data', target: 'src/server/data/ufo-catalog.json' },
];
const existingUnitTests = {
  domain: 'src/domain/map.test.js',
  application: 'src/application/editor.test.js',
  infrastructure: 'src/infrastructure/repository.test.js',
  state: 'src/state/editor.test.js',
  components: 'src/components/rendering/renderer.test.js',
  'frontend-bootstrap': 'src/domain/map.test.js',
  'server-application': 'src/server/application/gameDataService.test.js',
  webapi: 'src/server/webapi/gameController.test.js',
  'server-bootstrap': 'src/server/application/gameDataService.test.js',
};
const relationships = layers.flatMap((layer) =>
  targets.map((target) => ({
    source: layer.source,
    target: target.target,
    label: `${layer.name} -> ${target.name}`,
    allowed: layer.allows.includes(target.name),
  })),
);
const importKinds = ['import', 're-export', 'dynamic-import', 'require'];
const pathKinds = ['relative', 'redundant-relative', 'absolute'];
const nestedCases = [
  {
    source: 'src/components/rendering/deep/boundaryProbe.js',
    target: 'src/domain/map.js',
    allowed: false,
  },
  {
    source: 'src/server/application/internal/deep/boundaryProbe.js',
    target: 'src/application/editor.js',
    allowed: false,
  },
  {
    source: 'src/server/webapi/internal/deep/boundaryProbe.js',
    target: 'src/server/application/gameDataService.js',
    allowed: true,
  },
  {
    source: 'src/server/webapi/internal/deep/boundaryProbe.js',
    target: 'src/server/app.js',
    allowed: false,
  },
  {
    source: 'src/server/webapi/internal/deep/boundaryProbe.js',
    target: 'src/application/editor.js',
    allowed: false,
  },
  {
    source: 'src/server/application/internal/deep/boundaryProbe.js',
    target: 'src/server/application/pathsService.js',
    allowed: true,
  },
];
const packageCases = [
  ['src/server/application/boundaryProbe.js', 'express-zod-api', false],
  ['src/server/application/boundaryProbe.test.js', 'express-zod-api', false],
  ['src/server/webapi/boundaryProbe.js', 'express-zod-api', true],
  ['src/server/application/boundaryProbe.js', 'express', false],
  ['src/server/application/internal/boundaryProbe.js', 'express', false],
  ['src/server/application/boundaryProbe.test.js', 'express', false],
  ['src/server/webapi/boundaryProbe.js', 'express', true],
  ...['node:fs', 'node:fs/promises', 'fs', 'fs/promises', 'yaml'].flatMap(
    (dependency) => [
      ['src/server/webapi/internal/boundaryProbe.js', dependency, false],
      ['src/server/webapi/boundaryProbe.test.js', dependency, true],
      ['src/server/webapi/boundaryProbe.test.jsx', dependency, true],
      ['src/server/application/boundaryProbe.js', dependency, true],
    ],
  ),
  ['src/domain/boundaryProbe.js', 'react', true],
];
const serverFrontendLibraries = [
  'react',
  'react/jsx-runtime',
  'react-dom',
  'react-dom/client',
  'zustand',
  'zustand/vanilla',
];
const serverPackages = [
  [
    'src/server/application/internal/boundaryProbe.js',
    'express-zod-api',
    false,
  ],
  [
    'src/server/application/internal/boundaryProbe.js',
    'express-zod-api/documentation',
    false,
  ],
  ['src/server/application/boundaryProbe.test.js', 'express-zod-api', false],
  ['src/server/webapi/internal/boundaryProbe.js', 'express-zod-api', true],
  ['src/server/application/internal/boundaryProbe.js', 'express', false],
  [
    'src/server/application/internal/boundaryProbe.js',
    'express/lib/express.js',
    false,
  ],
  ['src/server/application/boundaryProbe.test.js', 'express', false],
  ['src/server/application/boundaryProbe.js', 'node:fs/promises', true],
  ['src/server/application/boundaryProbe.js', 'yaml', true],
  ['src/server/webapi/internal/boundaryProbe.js', 'express', true],
  ...[
    'node:fs',
    'node:fs/promises',
    'fs',
    'fs/promises',
    'yaml',
    'yaml/util',
  ].flatMap((dependency) => [
    ['src/server/webapi/internal/boundaryProbe.js', dependency, false],
    ['src/server/webapi/boundaryProbe.test.js', dependency, true],
    ['src/server/webapi/boundaryProbe.test.jsx', dependency, true],
  ]),
  ['src/server/app.js', 'express', true],
  ['src/server/index.js', 'node:http', true],
];

it.each(relationships)(
  'Boundaries_LayerDependencies_$label_EnforcesArchitecture',
  async ({ source, target, allowed }) => {
    // Arrange
    const dependency = getImportPath(source, target);
    // Act
    const messages = await lintDependency(source, dependency);
    // Assert
    expect(messages).toHaveLength(allowed ? 0 : 1);
    if (!allowed) {
      expect(messages[0].ruleId).toBe('boundaries/dependencies');
    }
  },
);

it.each(relationships)(
  'Boundaries_UnitDependencies_$label_InheritsLayerRules',
  async ({ source, target, allowed }) => {
    // Arrange
    const unitTest = source.replace(/\.(js|jsx)$/, '.test.$1');
    const dependency = getImportPath(unitTest, target);
    // Act
    const messages = await lintDependency(unitTest, dependency);
    // Assert
    expect(messages).toHaveLength(allowed ? 0 : 1);
  },
);

it.each(layers)(
  'Boundaries_UnitHelperAccess_$name_AllowsFixtures',
  async ({ source }) => {
    // Arrange
    const unitTest = source.replace(/\.(js|jsx)$/, '.test.$1');
    const dependency = getImportPath(unitTest, 'tests/fixtures/ufo.js');
    // Act
    const messages = await lintDependency(unitTest, dependency);
    // Assert
    expect(messages).toEqual([]);
  },
);

it.each(layers)(
  'Boundaries_ProductionImports_$name_RejectsTestsHelpersAndTooling',
  async ({ name, source }) => {
    // Arrange
    const forbidden = [
      existingUnitTests[name],
      'tests/fixtures/ufo.js',
      'tests/integration/api.test.js',
      'scripts/dev.js',
      'eslint.config.js',
    ];
    // Act
    const results = await Promise.all(
      forbidden.map((dependency) =>
        lintDependency(source, getImportPath(source, dependency)),
      ),
    );
    // Assert
    for (const messages of results) {
      expect(messages).toHaveLength(1);
      expect(messages[0].ruleId).toBe('boundaries/dependencies');
    }
  },
);

it.each([
  'tests/integration/api.test.js',
  'tests/browser/editor.integration.test.jsx',
  'tests/e2e/viewer.test.js',
  'tests/fixtures/server.js',
  'scripts/dev.js',
])(
  'Boundaries_CrossLayerAccess_%s_AllowsProductionDependencies',
  async (source) => {
    // Arrange
    const dependencies = targets.map(({ target }) =>
      getImportPath(source, target),
    );
    // Act
    const results = await Promise.all(
      dependencies.map((dependency) => lintDependency(source, dependency)),
    );
    // Assert
    expect(results.flat()).toEqual([]);
  },
);

it.each(importKinds)(
  'Boundaries_ImportSyntax_%s_EnforcesNormalizedPaths',
  async (kind) => {
    // Arrange
    const cases = nestedCases.flatMap((entry) =>
      pathKinds.map((pathKind) => ({
        ...entry,
        dependency: getImportPath(entry.source, entry.target, pathKind),
      })),
    );
    // Act
    const results = await Promise.all(
      cases.map(({ source, dependency }) =>
        lintDependency(source, dependency, kind),
      ),
    );
    // Assert
    for (const [index, messages] of results.entries()) {
      expect(messages, `${kind}: ${cases[index].dependency}`).toHaveLength(
        cases[index].allowed ? 0 : 1,
      );
    }
  },
);

it.each(packageCases)(
  'Boundaries_PackageRestriction_%s_%s_EnforcesExistingBan',
  async (source, dependency, allowed) => {
    // Arrange
    const code = `import ${JSON.stringify(dependency)};\n`;
    // Act
    const messages = await lintSource(source, code);
    // Assert
    expect(messages).toHaveLength(allowed ? 0 : 1);
    if (!allowed) {
      expect(messages[0].ruleId).toBe('no-restricted-imports');
    }
  },
);

it.each(importKinds)(
  'ServerBoundaries_FrontendLibrary_%s_RejectsBackendDependencies',
  async (kind) => {
    // Arrange
    const sources = [
      'src/server/application/internal/boundaryProbe.js',
      'src/server/application/boundaryProbe.test.js',
      'src/server/webapi/internal/boundaryProbe.js',
      'src/server/webapi/boundaryProbe.test.js',
      'src/server/app.js',
      'src/server/index.js',
    ];
    const cases = sources.flatMap((source) =>
      serverFrontendLibraries.map((dependency) => ({ source, dependency })),
    );
    // Act
    const results = await Promise.all(
      cases.map(({ source, dependency }) =>
        lintDependency(source, dependency, kind),
      ),
    );
    // Assert
    for (const [index, messages] of results.entries()) {
      expect(
        messages,
        `${cases[index].source}: ${cases[index].dependency}`,
      ).toHaveLength(1);
      expect(messages[0]).toMatchObject({
        ruleId: 'boundaries/dependencies',
        message: expect.stringContaining(
          'Server modules must not depend on frontend libraries.',
        ),
      });
    }
  },
);

it.each(importKinds)(
  'ServerBoundaries_PackageAccess_%s_PreservesLayerAndTestPermissions',
  async (kind) => {
    // Arrange
    const cases = serverPackages;
    // Act
    const results = await Promise.all(
      cases.map(([source, dependency]) =>
        lintDependency(source, dependency, kind),
      ),
    );
    // Assert
    for (const [index, messages] of results.entries()) {
      const [source, dependency, allowed] = cases[index];
      expect(messages, `${source}: ${dependency}`).toHaveLength(
        allowed ? 0 : 1,
      );
      if (!allowed) {
        expect(messages[0].ruleId).toBe(
          kind === 'import' || kind === 're-export'
            ? 'no-restricted-imports'
            : 'boundaries/dependencies',
        );
      }
    }
  },
);

it.each([
  'src/new-layer/boundaryProbe.js',
  'src/new-layer/BoundaryProbe.jsx',
  'src/boundaryProbe.js',
])('Boundaries_UnknownSource_%s_RequiresClassification', async (source) => {
  // Arrange
  const code = 'export const value = 1;\n';
  // Act
  const messages = await lintSource(source, code);
  // Assert
  expect(messages).toHaveLength(1);
  expect(messages[0]).toMatchObject({
    ruleId: 'boundaries/no-unknown-files',
    message: expect.stringMatching(/file pattern.*known element/i),
  });
});

it('Boundaries_UnknownLocalTarget_RejectsUnclassifiedDependencies', async () => {
  // Arrange
  const source = 'src/domain/boundaryProbe.js';
  const dependency = getImportPath(source, 'README.md');
  // Act
  const messages = await lintDependency(source, dependency);
  // Assert
  expect(messages).toHaveLength(1);
  expect(messages[0].ruleId).toBe('boundaries/dependencies');
});

it.each(['src/components/BoundaryProbe.jsx', 'src/main.js'])(
  'Boundaries_ComponentStyles_%s_AllowsScss',
  async (source) => {
    // Arrange
    const dependency = getImportPath(
      source,
      'src/components/Editor.module.scss',
    );
    // Act
    const messages = await lintDependency(source, dependency);
    // Assert
    expect(messages).toEqual([]);
  },
);

it('Boundaries_DifferentWorkingDirectory_KeepsProjectRelativeClassification', async () => {
  // Arrange
  const nestedEslint = new ESLint({ cwd: path.join(projectRoot, 'src') });
  const filePath = path.join(
    projectRoot,
    'src/server/application/boundaryProbe.js',
  );
  // Act
  const results = await Promise.all([
    nestedEslint.lintText("import './pathsService.js';\n", { filePath }),
    nestedEslint.lintText("import '../../application/editor.js';\n", {
      filePath,
    }),
  ]);
  // Assert
  expect(results[0][0].messages).toEqual([]);
  expect(results[1][0].messages).toHaveLength(1);
  expect(results[1][0].messages[0].ruleId).toBe('boundaries/dependencies');
});

function getImportPath(source, target, kind = 'relative') {
  const absolute = path.resolve(projectRoot, target);
  if (kind === 'absolute') {
    return absolute;
  }

  const relative = path
    .relative(path.dirname(path.resolve(projectRoot, source)), absolute)
    .split(path.sep)
    .join('/');
  if (kind === 'redundant-relative') {
    return `./${relative}`;
  }

  return relative.startsWith('.') ? relative : `./${relative}`;
}

function lintDependency(source, dependency, kind = 'import') {
  const specifier = JSON.stringify(dependency);
  const code = {
    import: `import ${specifier};\n`,
    're-export': `export * from ${specifier};\n`,
    'dynamic-import': `void import(${specifier});\n`,
    require: `require(${specifier});\n`,
  }[kind];

  return lintSource(source, code);
}

async function lintSource(source, code) {
  const [result] = await eslint.lintText(code, {
    filePath: path.resolve(projectRoot, source),
  });

  return result.messages.filter(
    ({ ruleId, fatal }) =>
      fatal ||
      ruleId?.startsWith('boundaries/') ||
      ruleId === 'no-restricted-imports',
  );
}
