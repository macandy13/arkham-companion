import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: [
      'packages/*/src/**/*.test.ts',
      'apps/*/src/**/*.test.{ts,tsx}',
      'apps/*/scripts/**/*.test.ts',
    ],
    setupFiles: ['apps/web/src/test_setup.ts'],
    // Test files share their worker's module cache instead of each importing the engine, the
    // scenarios and a fresh jsdom again: setting those up, not the tests, took two thirds of a run
    // (83 s locally, 40 s without). The files keep no module state between them, which a run with
    // the files shuffled (`--sequence.shuffle.files`) shows.
    isolate: false,
    coverage: {
      provider: 'v8',
      include: ['packages/*/src/**', 'apps/web/src/**', 'apps/web/scripts/**'],
      exclude: [
        '**/*.test.{ts,tsx}',
        // Shared test helpers run only inside the tests.
        '**/*.test_support.{ts,tsx}',
        // Entry points and network scripts are covered by E2E / the carddata check workflow.
        'apps/web/src/main.tsx',
        'apps/web/src/test_setup.ts',
        'packages/carddata/src/fetch.ts',
        'packages/carddata/src/campaign_guides_fetch.ts',
        'apps/web/scripts/screencast/cli.ts',
        'apps/web/scripts/spotlight/cli.ts',
        'packages/merge_gate/src/cli.ts',
        'packages/merge_gate/src/verdict_cli.ts',
        'packages/review_digest/src/cli.ts',
        'packages/review_tour/src/cli.ts',
        'packages/refactor_scan/src/cli.ts',
        'packages/play_tester/src/cli.ts',
        'apps/web/src/playtest/cli.ts',
        'apps/web/scripts/tsconfig.json',
      ],
      reporter: ['text-summary', 'json-summary', 'html'],
      // Floors, not targets: CI fails if coverage drops below them. Raise them as coverage grows.
      // The engine is pure logic and the heart of the app, so it gets a higher bar.
      thresholds: {
        lines: 80,
        statements: 80,
        functions: 80,
        branches: 80,
        'packages/engine/src/**': {
          lines: 95,
          statements: 95,
          functions: 90,
          branches: 85,
        },
      },
    },
  },
});
