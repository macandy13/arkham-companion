import type { Brand } from '@arkham/engine';

/** A git commit's full SHA, the one a build was made from. */
export type CommitSha = Brand<string, 'CommitSha'>;

/** The number of a pull request on the app's repository. */
export type PullRequestNumber = Brand<number, 'PullRequestNumber'>;

/**
 * Where a build is served, told by the base path it was built for (`deploymentOf`): the live app
 * (`deploy.yml`, every push to main), a pull request's preview (`preview.yml`) or a local build
 * (`pnpm dev`, the E2E build).
 */
export type Deployment =
  | { readonly kind: 'live' }
  | { readonly kind: 'preview'; readonly pullRequest: PullRequestNumber }
  | { readonly kind: 'local' };

/**
 * Which build of the app is running, shown on the About page so the players can tell which
 * deployment they are looking at. The version alone can't tell: main deploys on every push, and
 * a release bumps it only after an hour without one (release.yml). vite.config.ts writes the
 * values into the bundle.
 */
export interface BuildInfo {
  /** The release version, from the root package.json that Release Please bumps. */
  readonly version: string;
  /** The commit the build was made from; missing when the build couldn't ask git. */
  readonly commit?: CommitSha;
  /** When the build was made. */
  readonly builtAt: Date;
  readonly deployment: Deployment;
}

/** The repository the app is built from, which the commit and the preview's pull request link into. */
export const REPOSITORY_URL = 'https://github.com/macandy13/arkham-companion';

/** Tells the deployment from the base path the build was made for (`VITE_BASE`). */
export function deploymentOf(base: string): Deployment {
  const preview = /\/pr-preview\/pr-(\d+)\/$/.exec(base);
  if (preview) return { kind: 'preview', pullRequest: Number(preview[1]) as PullRequestNumber };
  return base === '/' ? { kind: 'local' } : { kind: 'live' };
}

/**
 * Whether the app was built as a PR preview (`preview.yml` builds it under `pr-preview/pr-<n>/`
 * of the live app's site). A preview shares the live app's origin, and so its database, so it
 * must not change what the live app saved (`StoreOptions.migrateOlderLogs`).
 */
export function isPreviewBuild(base: string): boolean {
  return deploymentOf(base).kind === 'preview';
}

/** The running build, from what vite.config.ts wrote into the bundle. */
export function currentBuild(): BuildInfo {
  const env = import.meta.env;
  return {
    version: env.VITE_APP_VERSION ?? '0.0.0',
    commit: env.VITE_APP_COMMIT ? (env.VITE_APP_COMMIT as CommitSha) : undefined,
    // Tests run without vite.config.ts's values; they pass their own build to the page.
    builtAt: new Date(env.VITE_APP_BUILT_AT ?? 0),
    deployment: deploymentOf(env.BASE_URL),
  };
}
