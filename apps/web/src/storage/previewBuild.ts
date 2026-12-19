/**
 * Whether the app was built as a PR preview (`preview.yml` builds it under `pr-preview/pr-<n>/`
 * of the live app's site). A preview shares the live app's origin, and so its database, so it
 * must not change what the live app saved (`StoreOptions.migrateOlderLogs`).
 */
export function isPreviewBuild(base: string): boolean {
  return /\/pr-preview\/pr-\d+\/$/.test(base);
}
