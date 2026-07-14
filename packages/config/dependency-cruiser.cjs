/**
 * Architecture boundary rules for Editorial Core NestJS modules.
 * Locked decision (01-architecture.md): no cross-module imports;
 * modules communicate via public interfaces and events only.
 *
 * Module directories under apps/editorial-core/src/modules/* map 1:1
 * to Postgres schemas: stories, taxonomy, curation, media, workflow,
 * staff, publishing, audit (+ core).
 *
 * Run: pnpm --filter @newsroom/editorial-core lint:arch
 */
const path = require("node:path");

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-cross-module-deep-imports',
      severity: 'error',
      comment:
        'Modules must not import another module’s internals. Use the module’s public barrel (index.ts) or domain events.',
      from: {
        path: '^src/modules/([^/]+)/',
      },
      to: {
        path: '^src/modules/([^/]+)/',
        pathNot: '^src/modules/$1/',
        dependencyTypesNot: ['type-only'],
      },
    },
    {
      name: 'no-circular',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'no-orphans',
      severity: 'warn',
      from: {
        orphan: true,
        pathNot: [
          '(^|/)\\.[^/]+\\.(js|cjs|mjs|ts|json)$',
          '\\.d\\.ts$',
          '(^|/)tsconfig\\.json$',
          '(^|/)jest\\.config\\.(cjs|js|ts)$',
          'main\\.ts$',
          'index\\.ts$',
          'schema\\.ts$',
          'permissions\\.ts$',
          'auth\\.types\\.ts$',
        ],
      },
      to: {},
    },
  ],
  options: {
    doNotFollow: {
      path: ['node_modules', 'dist', 'drizzle'],
    },
    tsConfig: {
      fileName: path.join(__dirname, "../../apps/editorial-core/tsconfig.json"),
    },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default'],
    },
    reporterOptions: {
      text: { highlightFocused: true },
    },
  },
};
