/** The device a golden project photographs, as the page's picture toggle names it. */
export type Device = 'desktop' | 'phone' | 'tablet';

/** Where the committed goldens live; one directory per Playwright project below it. */
export const GOLDEN_DIR = 'apps/web/e2e/__screenshots__';

/** The golden projects (`apps/web/playwright.config.ts`) in the order the toggle lists them. */
const PROJECTS: readonly { readonly project: string; readonly device: Device }[] = [
  { project: 'screenshot', device: 'desktop' },
  { project: 'screenshot-phone', device: 'phone' },
  { project: 'flow-picture', device: 'tablet' },
];

/** One device's golden of a stop's picture, as repo paths at the base and head commits. */
export interface PictureVariant {
  readonly device: Device;
  /** Absent when the PR adds the golden. */
  readonly before?: string;
  /** Absent when the PR removes it. */
  readonly after?: string;
}

/**
 * The goldens a stop's `picture` names, for every device that has it at the base or the head
 * commit. Throws when no device has it, so a misspelt name fails the page instead of showing nothing.
 */
export function pictureVariants(
  picture: string,
  baseFiles: ReadonlySet<string>,
  headFiles: ReadonlySet<string>,
): PictureVariant[] {
  const variants = PROJECTS.flatMap(({ project, device }): PictureVariant[] => {
    const path = `${GOLDEN_DIR}/${project}/${picture}`;
    const before = baseFiles.has(path) ? { before: path } : {};
    const after = headFiles.has(path) ? { after: path } : {};
    return baseFiles.has(path) || headFiles.has(path) ? [{ device, ...before, ...after }] : [];
  });
  if (variants.length === 0) {
    throw new Error(
      `No golden named ${picture} below ${GOLDEN_DIR}/<project>/ at the base or head commit`,
    );
  }
  return variants;
}

/** A golden's repo path → its name below the project directory, as a stop's `picture` names it. */
function pictureName(path: string): string | undefined {
  const project = PROJECTS.find(({ project }) => path.startsWith(`${GOLDEN_DIR}/${project}/`));
  return project && path.slice(`${GOLDEN_DIR}/${project.project}/`.length);
}

/**
 * The goldens the PR adds, rewrites or removes that the tour names nowhere, each name once whatever devices
 * have it: new screens first, then rewritten ones. The page shows them after the stops, so a
 * changed screen reaches the reviewer even when no stop picked it.
 */
export function unnamedChangedPictures(
  changedFiles: readonly string[],
  baseFiles: ReadonlySet<string>,
  named: ReadonlySet<string>,
): string[] {
  const names = [...new Set(changedFiles.map(pictureName))]
    .filter((name): name is string => name !== undefined && !named.has(name))
    .sort();
  const isNew = (name: string) =>
    PROJECTS.every(({ project }) => !baseFiles.has(`${GOLDEN_DIR}/${project}/${name}`));
  return [...names.filter(isNew), ...names.filter((name) => !isNew(name))];
}

/**
 * A golden's caption, read back from its name: Playwright names the file after the test's title
 * with each run of other characters as a dash (`play_act.spec.ts/advance-the-act.png` →
 * "play_act: advance the act"). A long title is cut in the middle and marked with a short hash
 * (`--2e1b0-`), shown as an ellipsis.
 */
export function pictureCaption(name: string): string {
  const spec = /([^/]+)\.spec\.ts\//.exec(name)?.[1];
  const title = (name.split('/').at(-1) ?? name)
    .replace(/\.png$/, '')
    .replace(/--[0-9a-f]{5}-/, ' … ')
    .replace(/-+/g, ' ')
    .trim();
  return spec ? `${spec}: ${title}` : title;
}
