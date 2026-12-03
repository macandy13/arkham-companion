/**
 * Changed goldens grouped by what changed, for UI changes that bring no new text and so no
 * spotlight behaviour (`spotlight.ts`): a restyled button rewrites every golden that shows it,
 * and the review page should picture that change once, not once per golden.
 */

/** A decoded picture: RGBA bytes, row by row. */
export interface Picture {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8Array;
}

/** A rectangle of a picture, in pixels. */
export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** A golden the PR rewrites, decoded at the base and the head. */
export interface ChangedGolden {
  /** The name below its project directory (`shots/game_screen.spec.ts/<test>.png`). */
  readonly name: string;
  readonly before: Picture;
  readonly after: Picture;
}

/**
 * How far a channel may differ before a pixel counts as changed: antialiased edges vary by a
 * few steps between runs (the goldens allow a few pixels of noise for the same reason).
 */
const CHANNEL_NOISE = 24;

/** The share of pixels two crops may differ by and still show the same change. */
const SAME_CHANGE = 0.02;

function pixelDiffers(a: Picture, b: Picture, x: number, y: number): boolean {
  const i = (y * a.width + x) * 4;
  const j = (y * b.width + x) * 4;
  for (let c = 0; c < 4; c++) {
    if (Math.abs((a.data[i + c] ?? 0) - (b.data[j + c] ?? 0)) > CHANNEL_NOISE) return true;
  }
  return false;
}

/** The smallest box around every changed pixel; the whole picture when its size changed. */
export function changedBox(before: Picture, after: Picture): Box | undefined {
  if (before.width !== after.width || before.height !== after.height) {
    return { x: 0, y: 0, width: after.width, height: after.height };
  }
  let [left, top, right, bottom] = [after.width, after.height, -1, -1];
  for (let y = 0; y < after.height; y++) {
    for (let x = 0; x < after.width; x++) {
      if (!pixelDiffers(before, after, x, y)) continue;
      [left, top] = [Math.min(left, x), Math.min(top, y)];
      [right, bottom] = [Math.max(right, x), Math.max(bottom, y)];
    }
  }
  return right < 0
    ? undefined
    : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

function crop(picture: Picture, box: Box): Picture {
  const data = new Uint8Array(box.width * box.height * 4);
  for (let y = 0; y < box.height; y++) {
    const from = ((box.y + y) * picture.width + box.x) * 4;
    data.set(picture.data.subarray(from, from + box.width * 4), y * box.width * 4);
  }
  return { width: box.width, height: box.height, data };
}

/** Whether two crops show the same thing: the same size, and nearly every pixel alike. */
function alike(a: Picture, b: Picture): boolean {
  if (a.width !== b.width || a.height !== b.height) return false;
  let differing = 0;
  for (let y = 0; y < a.height; y++) {
    for (let x = 0; x < a.width; x++) if (pixelDiffers(a, b, x, y)) differing++;
  }
  return differing <= SAME_CHANGE * a.width * a.height;
}

/** Goldens that show the same change, led by the one that pictures it. */
export interface GoldenGroup {
  readonly names: readonly string[];
  /** Where the change sits in the first golden; absent when its size changed. */
  readonly box?: Box;
}

/**
 * The goldens grouped by their change: two goldens show the same change when the region that
 * changed looks alike before and after, wherever it sits on the screen. Goldens that only differ
 * by noise are left out. Groups come largest first, each led by its first golden by name.
 */
export function groupChanges(goldens: readonly ChangedGolden[]): GoldenGroup[] {
  const groups: { before: Picture; after: Picture; names: string[]; box?: Box }[] = [];
  for (const golden of [...goldens].sort((a, b) => a.name.localeCompare(b.name))) {
    const box = changedBox(golden.before, golden.after);
    if (!box) continue;
    const sameSize =
      golden.before.width === golden.after.width && golden.before.height === golden.after.height;
    const [before, after] = sameSize
      ? [crop(golden.before, box), crop(golden.after, box)]
      : [golden.before, golden.after];
    const group = groups.find((other) => alike(other.before, before) && alike(other.after, after));
    if (group) group.names.push(golden.name);
    else groups.push({ before, after, names: [golden.name], ...(sameSize && { box }) });
  }
  return groups
    .map(({ names, box }) => ({ names, ...(box && { box }) }))
    .sort((a, b) => b.names.length - a.names.length);
}

/** The outline colour of the spotlight fixture's pictures, so both kinds read alike. */
const OUTLINE = [0xe0, 0x24, 0x9a, 0xff] as const;
/** How far the outline sits outside the box, and how thick it is. */
const [OUTLINE_GAP, OUTLINE_WIDTH] = [4, 3];

/** Draws an outline around `box` into `picture`, clipped to its edges, as the page shows a change. */
export function outline(picture: Picture, box: Box): void {
  const left = box.x - OUTLINE_GAP - OUTLINE_WIDTH;
  const top = box.y - OUTLINE_GAP - OUTLINE_WIDTH;
  const right = box.x + box.width - 1 + OUTLINE_GAP + OUTLINE_WIDTH;
  const bottom = box.y + box.height - 1 + OUTLINE_GAP + OUTLINE_WIDTH;
  for (let y = Math.max(0, top); y <= Math.min(picture.height - 1, bottom); y++) {
    for (let x = Math.max(0, left); x <= Math.min(picture.width - 1, right); x++) {
      const edge =
        x < left + OUTLINE_WIDTH ||
        x > right - OUTLINE_WIDTH ||
        y < top + OUTLINE_WIDTH ||
        y > bottom - OUTLINE_WIDTH;
      if (edge) picture.data.set(OUTLINE, (y * picture.width + x) * 4);
    }
  }
}

/** How many groups the review page pictures, largest first; the rest are only counted. */
export const GROUP_LIMIT = 3;

/**
 * A golden's caption, read back from its name: Playwright names the file after the test's title
 * with each run of other characters as a dash (`play_act.spec.ts/advance-the-act.png` →
 * "play_act.spec.ts › advance the act"). A long title is cut and marked with a short hash
 * (`--2e1b0-`), shown as an ellipsis.
 */
export function goldenCaption(name: string): string {
  const parts = name.split('/');
  const title = (parts.at(-1) ?? name)
    .replace(/\.png$/, '')
    .replace(/--[0-9a-f]{5}-/, ' … ')
    .replace(/-+/g, ' ')
    .trim();
  return [parts.at(-2), title].filter(Boolean).join(' › ');
}
