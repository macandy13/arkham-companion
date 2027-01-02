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
