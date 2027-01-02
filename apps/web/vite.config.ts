import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { MARK_COLOURS } from './src/brand/appMark';
import { appShellNavigation } from './src/pwa/appShellNavigation';
import { cardImageCaching } from './src/pwa/cardImageCaching';
import { GUIDE_READER_FILES, guideCaching, guideReaderCaching } from './src/pwa/guideCaching';

const base = process.env.VITE_BASE ?? '/';

/** The values `BuildInfo` is read from (src/about/build_env.d.ts), as `import.meta.env` keys. */
interface BuildValues {
  readonly VITE_APP_VERSION: string;
  readonly VITE_APP_COMMIT: string;
  readonly VITE_APP_BUILT_AT: string;
}

/**
 * The E2E build's values: fixed, so the About page's golden changes neither with each commit nor
 * with each release.
 */
const E2E_BUILD: BuildValues = {
  VITE_APP_VERSION: '0.1.0',
  VITE_APP_COMMIT: '0123456789abcdef0123456789abcdef01234567',
  VITE_APP_BUILT_AT: '2026-01-01T12:00:00.000Z',
};

/**
 * This build's version, commit and time. A PR preview names the PR's head (`BUILD_COMMIT`,
 * preview.yml): its checkout is the merge with main, a commit nobody can look up.
 */
function thisBuild(): BuildValues {
  const rootPackage: unknown = JSON.parse(
    readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
  );
  return {
    VITE_APP_VERSION: (rootPackage as { version: string }).version,
    VITE_APP_COMMIT: process.env.BUILD_COMMIT ?? headCommit(),
    VITE_APP_BUILT_AT: new Date().toISOString(),
  };
}

function headCommit(): string {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  } catch (error) {
    console.warn('No git commit for the About page; it shows none.', error);
    return '';
  }
}

function defines(values: BuildValues): Record<string, string> {
  return Object.fromEntries(
    Object.entries(values).map(([key, value]) => [`import.meta.env.${key}`, JSON.stringify(value)]),
  );
}

export default defineConfig(({ mode }) => ({
  define: defines(mode === 'e2e' ? E2E_BUILD : thisBuild()),
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        navigateFallbackAllowlist: [appShellNavigation(base)],
        // Fonts and the playmat drawings are part of the app shell, so the PWA looks the same offline.
        globPatterns: ['**/*.{js,css,html,woff2,svg,webp}'],
        // The design prototypes change while they are discussed; precached, a phone keeps showing an old copy.
        globIgnores: ['prototype/**', GUIDE_READER_FILES],
        runtimeCaching: [cardImageCaching, guideCaching, guideReaderCaching],
      },
      manifest: {
        name: 'Arkham Companion',
        short_name: 'Arkham',
        display: 'standalone',
        orientation: 'any',
        // The icons' ground, the night table, so the splash screen matches the app and its icon.
        background_color: MARK_COLOURS.ground,
        theme_color: MARK_COLOURS.ground,
        // Written by scripts/app_icon.ts from the app mark (src/brand/appMark.ts).
        icons: [
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          {
            src: 'icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
    }),
  ],
  base,
  build: {
    // The game's symbols stay files of their own: inlined as base64 into the stylesheet they
    // barely compress, and the service worker precaches them for offline play anyway. So do the
    // token faces: only one set of the two shows, and inlined the stylesheet would carry both.
    assetsInlineLimit: (file) =>
      file.includes('/src/symbols/') || file.includes('/src/tokens/') ? false : undefined,
    // The service worker caches no file above 2 MiB, and the build fails on one: the scenarios,
    // with the engine they are written in, grow with every campaign and get a file of their own.
    rolldownOptions: {
      output: { codeSplitting: { groups: [{ name: 'game', test: /\/packages\/scenarios\// }] } },
    },
  },
}));
