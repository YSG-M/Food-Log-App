// Enforces the dependency direction in docs/ARCHITECTURE.md §4-5.
const B = '^backend/src/';
module.exports = {
  forbidden: [
    { name: 'no-circular', severity: 'error', from: {}, to: { circular: true } },
    {
      name: 'pure-core',
      comment: 'nutrition/ and parse/ are pure rules: no I/O, no other app modules.',
      severity: 'error',
      from: { path: `${B}(nutrition|parse)/` },
      to: { path: `${B}`, pathNot: `${B}(nutrition|parse)/` },
    },
    {
      name: 'goals-compute-pure',
      severity: 'error',
      from: { path: `${B}goals/compute\\.ts$` },
      to: { path: `${B}`, pathNot: `${B}(nutrition|goals/compute)` },
    },
    {
      name: 'domain-not-routes',
      severity: 'error',
      from: { path: `${B}(nutrition|parse|foods|log|recipes|settings|goals|calendar|auth|adapters|db|lib)/` },
      to: { path: `${B}(routes/|index\\.ts$)` },
    },
    {
      name: 'routes-not-db',
      comment: 'Routes call domain services, never the database directly.',
      severity: 'error',
      from: { path: `${B}routes/` },
      to: { path: `${B}db/` },
    },
    {
      name: 'adapters-alone',
      severity: 'error',
      from: { path: `${B}adapters/` },
      to: { path: `${B}(foods|log|recipes|settings|goals|calendar|auth|db)/` },
    },
    {
      name: 'frontend-not-backend',
      severity: 'error',
      from: { path: '^frontend/' },
      to: { path: '^backend/' },
    },
    {
      name: 'lib-not-ui',
      severity: 'error',
      from: { path: '^frontend/src/lib/' },
      to: { path: '^frontend/src/(pages|components)/' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsConfig: { fileName: 'tsconfig.json' },
    tsPreCompilationDeps: true,
  },
};
