// A path, not `@arkham/util`: review-tour.yml runs the CLI with plain node, without an install.
import { capitalise, escapeHtml } from '../../util/src/string.ts';
import type { Device } from './pictures.ts';
import type { SpotlightBehaviour } from './spotlight.ts';
import type { Tour } from './tour.ts';

/**
 * Everything `renderMarkdown` needs, resolved by the CLI from the tour, the goldens and the
 * spotlight pictures.
 */
export interface TourInput {
  readonly pr: { readonly title: string; readonly headSha: string };
  readonly tour: Tour;
  /** The goldens of each of `tour.pictures`, in the same order, one per device that has it. */
  readonly pictures: readonly (readonly TourPicture[])[];
  /**
   * The PR's changed UI behaviours (`readSpotlight`); `pending` while the preview workflow is
   * still taking this push's pictures, absent when it has none for the PR.
   */
  readonly spotlight?: readonly SpotlightBehaviour[] | 'pending';
}

/** One device's golden or spotlight picture, as image URLs before and after the PR. */
export interface TourPicture {
  readonly device: Device;
  /** Whether the PR adds, removes or rewrites this golden; only then is it shown before and after. */
  readonly changed: boolean;
  readonly before?: string;
  readonly after?: string;
}

/** A behaviour's texts as its caption quotes them: the first few, each cut short. */
export function captionTexts(texts: readonly string[]): string {
  const shown = texts.slice(0, CAPTION_TEXTS).map((text) => `“${shownText(text)}”`);
  const more = texts.length - shown.length;
  return [...shown, ...(more > 0 ? [`${more} more`] : [])].join(', ');
}

/** How many of a behaviour's texts its caption quotes, and how long each may be. */
const CAPTION_TEXTS = 3;
const CAPTION_LENGTH = 40;

/** A translation as a reader sees it, cut short: a placeholder stands for some text. */
function shownText(text: string): string {
  const shown = text.replace(/\{\{\s*[\w.]+\s*\}\}/g, '…');
  return shown.length > CAPTION_LENGTH ? `${shown.slice(0, CAPTION_LENGTH - 1).trimEnd()}…` : shown;
}

const CONVENTIONAL_TITLE = /^(\w+(?:\([^)]*\))?!?):\s*(.+?)(?:\s*\(([^)]+)\))?$/;

/**
 * Splits a Conventional Commit title into a headline and the labels the kicker shows:
 * `feat(web): draw a weakness (ME.26c)` → "Draw a weakness" and `feat(web)`, `ME.26c`.
 */
export function splitTitle(title: string): { headline: string; labels: string[] } {
  const parts = CONVENTIONAL_TITLE.exec(title);
  if (!parts?.[1] || !parts[2]) return { headline: title, labels: [] };
  return { headline: capitalise(parts[2]), labels: parts[3] ? [parts[1], parts[3]] : [parts[1]] };
}

/** Escaped text with `backticks` as code, the only markup a tour's text may use. */
export function inline(text: string): string {
  return escapeHtml(text).replace(/`([^`]+)`/g, '<code>$1</code>');
}
