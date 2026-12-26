/**
 * The build's own values, which vite.config.ts writes into the bundle (`buildDefines`) and
 * `currentBuild` reads. Unset in unit tests, which run without that config.
 */
interface ImportMetaEnv {
  /** The release version from the root package.json. */
  readonly VITE_APP_VERSION?: string;
  /** The full SHA of the commit built. */
  readonly VITE_APP_COMMIT?: string;
  /** When the build was made, as an ISO 8601 time. */
  readonly VITE_APP_BUILT_AT?: string;
}
