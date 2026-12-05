import type { SpotlightBehaviour } from './spotlight.ts';
import type { Tour } from './tour.ts';

/**
 * The `pictures` commit status `review-tour.yml` posts: a PR that changes what the app shows must
 * reach its review tour with a picture of the change, or say in its tour why there is none
 * (`Tour.noPicture`), so a UI change never depends on the session remembering a golden.
 */
export interface PictureCheck {
  readonly state: 'success' | 'failure' | 'pending';
  /** One line for the status, at most 140 characters as GitHub allows. */
  readonly description: string;
}

/** Files that decide what the app shows: its components, styles and pictures, and its English texts. */
const UI_FILE = /^apps\/web\/src\/(?:.+\.(?:tsx|css|svg)|i18n\/en\/.+\.ts)$/;
const TEST_FILE = /\.test(?:_support)?\.tsx?$/;

/** The PR's changed files that change what the app shows. */
export function uiFiles(changedFiles: readonly string[]): string[] {
  return changedFiles.filter((file) => UI_FILE.test(file) && !TEST_FILE.test(file));
}

/**
 * Passes a PR that leaves the UI alone, one whose page shows a picture of the change (a spotlight
 * behaviour, or a golden the tour names that the PR adds or rewrites: `changedGolden`), and one
 * whose tour says why there is none. Waits while the preview is still taking this push's
 * pictures; once it is done (`previewDone`) and took none, or otherwise, fails.
 */
export function pictureCheck({
  changedUi,
  tour,
  spotlight,
  changedGolden,
  previewDone,
}: {
  readonly changedUi: readonly string[];
  readonly tour: Tour | undefined;
  readonly spotlight: readonly SpotlightBehaviour[] | 'pending' | undefined;
  /** Whether the PR adds or rewrites the golden of that name on some device. */
  readonly changedGolden: (picture: string) => boolean;
  readonly previewDone: boolean;
}): PictureCheck {
  if (changedUi.length === 0) return { state: 'success', description: 'No UI change' };
  if (tour?.noPicture !== undefined) {
    return { state: 'success', description: cut(`No picture: ${tour.noPicture}`) };
  }
  const named = [...(tour?.stops ?? []), ...(tour?.evidence ?? [])].some(
    (item) => item.picture !== undefined && changedGolden(item.picture),
  );
  if ((Array.isArray(spotlight) && spotlight.length > 0) || named) {
    return { state: 'success', description: 'The review tour pictures the UI change' };
  }
  if (spotlight === 'pending' && !previewDone) {
    return { state: 'pending', description: 'Waiting for the PR preview to picture the UI change' };
  }
  if (spotlight === 'pending') {
    return {
      state: 'failure',
      description:
        'The PR preview took no pictures of this push (see its spotlight job); push again',
    };
  }
  return {
    state: 'failure',
    description: cut(
      `${changedUi.length === 1 ? '1 UI file changes' : `${changedUi.length} UI files change`} but no picture shows it: add a shot or flow that reaches it, or noPicture in the tour`,
    ),
  };
}

function cut(text: string): string {
  return text.length > 140 ? `${text.slice(0, 139)}…` : text;
}
