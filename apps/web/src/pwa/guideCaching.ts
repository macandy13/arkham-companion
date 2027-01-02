import type { VitePWAOptions } from 'vite-plugin-pwa';

/** One of Workbox's runtime caching rules, as `vite.config.ts` passes them to the plugin. */
type RuntimeCaching = NonNullable<VitePWAOptions['workbox']['runtimeCaching']>[number];

/**
 * The service worker's rule for the official campaign guides (Workbox `runtimeCaching`,
 * configured in `vite.config.ts`): a guide PDF fetched from FFG's server for its story passages
 * (`loadGuidePages`) is kept and served from the cache from then on, so the passages show offline.
 * The guides are fetched with CORS, so only whole, successful answers are kept; there are few of
 * them and each is large, hence a small cap that is dropped first when the quota runs out.
 */
export const guideCaching: RuntimeCaching = {
  urlPattern: /^https:\/\/cdn\.svc\.asmodee\.net\/production-fantasyflightgames\/uploads\/.+\.pdf$/,
  handler: 'CacheFirst',
  options: {
    cacheName: 'campaign-guides',
    cacheableResponse: { statuses: [200] },
    expiration: { maxEntries: 20, purgeOnQuotaError: true },
  },
};

/**
 * The files of pdf.js, which reads the guides: left out of the app's precache
 * (`GUIDE_READER_FILES` in `vite.config.ts`), since only players who turn story passages on need
 * them and they would more than half again the download of every install. They are kept the first
 * time a passage loads instead, so the guide opens offline from then on; each deploy names them
 * anew, so the cap drops old copies.
 */
export const guideReaderCaching: RuntimeCaching = {
  urlPattern: /\/assets\/pdf(\.worker)?-[\w-]+\.js$/,
  handler: 'CacheFirst',
  options: {
    cacheName: 'guide-reader',
    cacheableResponse: { statuses: [200] },
    expiration: { maxEntries: 4, purgeOnQuotaError: true },
  },
};

/** The precache's pattern for pdf.js's files, which `guideReaderCaching` keeps on demand instead. */
export const GUIDE_READER_FILES = 'assets/pdf{,.worker}-*.js';
