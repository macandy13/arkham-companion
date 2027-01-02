import type { TourPicture } from './tour_input.ts';

/**
 * The spotlight pictures of a PR (`docs/automation.md`, "Spotlight pictures"): one per changed
 * UI behaviour, before and after, on the tablet and the phone. The preview workflow writes them
 * with `behaviours.json` into the PR's `review-tour/pr-<n>/spotlight/` folder on gh-pages
 * (`apps/web/scripts/spotlight/cli.ts publish`), and the tour shows the first of them when it names no goldens itself.
 */
export interface SpotlightBehaviour {
  /**
   * The new texts that mark it, as written in the translations (`{{placeholders}}` and all);
   * none for a change only the goldens show.
   */
  readonly texts: readonly string[];
  /** The test that reached it, `play_act.spec.ts › advance the act`. */
  readonly test: string;
  /**
   * For a change no new text marks: how many rewritten goldens show it
   * (`apps/web/scripts/spotlight/golden_groups.ts`), pictured by the test's golden.
   */
  readonly goldens?: number;
  /** Its pictures, as `TourPicture`s whose URLs are relative to the page. */
  readonly pictures: readonly TourPicture[];
}

/** The folder below the PR's gh-pages folder that holds the pictures and `behaviours.json`. */
export const SPOTLIGHT_DIR = 'spotlight';

/** A picture's file name as the spotlight fixture writes it; anything else is refused. */
const PICTURE = /^[\w.-]+\.png$/;

/**
 * Reads `behaviours.json`. It was written by a run of the PR's own code, so every field is
 * checked and a picture must be a plain file name in the folder. Undefined when the file belongs
 * to another commit, so a push never shows the previous push's pictures.
 */
export function readSpotlight(json: unknown, head: string): SpotlightBehaviour[] | undefined {
  const file = json as { head?: unknown; behaviours?: unknown };
  if (file?.head !== head) return undefined;
  if (!Array.isArray(file.behaviours)) throw new Error('behaviours.json has no behaviours list');
  return file.behaviours.map((item: unknown, i) => readBehaviour(item, `behaviours[${i}]`));
}

function readBehaviour(json: unknown, path: string): SpotlightBehaviour {
  const item = json as Record<string, unknown>;
  const texts = item?.texts;
  if (!Array.isArray(texts) || !texts.every((text) => typeof text === 'string')) {
    throw new Error(`${path}.texts must be a list of strings`);
  }
  if (typeof item.test !== 'string') throw new Error(`${path}.test must be a string`);
  const goldens = item.goldens;
  if (goldens !== undefined && (typeof goldens !== 'number' || !Number.isInteger(goldens))) {
    throw new Error(`${path}.goldens must be a whole number`);
  }
  const pictures = (['tablet', 'phone'] as const).flatMap((device): TourPicture[] => {
    const before = picture(item[device], 'before', `${path}.${device}`);
    const after = picture(item[device], 'after', `${path}.${device}`);
    if (after === undefined) return [];
    // The tablet project is what the page calls desktop elsewhere: the screenshot goldens' device.
    return [
      {
        device: device === 'tablet' ? 'desktop' : 'phone',
        changed: true,
        after,
        ...(before !== undefined && { before }),
      },
    ];
  });
  return { texts, test: item.test, ...(goldens !== undefined && { goldens }), pictures };
}

function picture(json: unknown, when: 'before' | 'after', path: string): string | undefined {
  const name = (json as Record<string, unknown> | undefined)?.[when];
  if (name === undefined) return undefined;
  if (typeof name !== 'string' || !PICTURE.test(name)) {
    throw new Error(`${path}.${when} must be a picture's file name`);
  }
  return `${SPOTLIGHT_DIR}/${name}`;
}
