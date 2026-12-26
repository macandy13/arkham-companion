/** Plain text out of ArkhamDB card markup, in linear scans where regexes would backtrack. */

/**
 * Drops `<i>…</i>` reminder text (case-insensitive) and every other `<…>` tag,
 * and any stray `<` or `>`, so the result never contains angle brackets.
 *
 * A `<i>` inside another tag still starts reminder text (as if reminder text
 * were removed first), so `<<i>x</i>` loses only the lone `<`. Once a search
 * for `</i>` or `>` has reached the end of the text (`hasClose`, `hasGt`) it
 * is not repeated, which keeps inputs such as thousands of unmatched `<i>` or
 * `<` linear. The text after an unterminated tag is kept.
 */
export function stripMarkup(text: string): string {
  let out = '';
  let hasClose = true;
  let hasGt = true;
  let i = 0;
  while (i < text.length) {
    const ch = text[i] as string;
    if (ch === '>') {
      i += 1;
    } else if (ch !== '<') {
      out += ch;
      i += 1;
    } else if (hasClose && startsWithIgnoreCase(text, i, '<i>')) {
      const close = indexOfIgnoreCase(text, '</i>', i + 3);
      hasClose = close !== -1;
      i = hasClose ? close + 4 : i + 3;
    } else {
      let end = i + 1;
      while (
        hasGt &&
        end < text.length &&
        text[end] !== '>' &&
        !(text[end] === '<' && startsWithIgnoreCase(text, end, '<i>'))
      ) {
        end++;
      }
      hasGt = hasGt && end < text.length;
      if (hasGt && text[end] === '>') {
        i = end + 1;
      } else {
        // The scan stopped at a `<i>` or the end: the chars before it hold no
        // `>`, so each `<` among them would stop at the same place. Skipping
        // them at once avoids rescanning them from every `<`.
        out += text.slice(i + 1, end).replaceAll('<', '');
        i = end;
      }
    }
  }
  return out;
}

/**
 * Replaces `[[Trait]]` with `Trait`; an unmatched `[[` stays as literal text.
 *
 * The position of the next `]` is cached because many `[[` can share one far
 * away `]`, and a search that found none is not repeated: both keep the scan
 * linear where a regex would backtrack.
 */
export function unwrapTraits(text: string): string {
  let out = '';
  let close = 0;
  let i = 0;
  while (i < text.length) {
    if (text.startsWith('[[', i)) {
      if (close !== -1 && close < i + 2) close = text.indexOf(']', i + 2);
      if (close > i + 2 && text[close + 1] === ']') {
        out += text.slice(i + 2, close);
        i = close + 2;
        continue;
      }
    }
    out += text[i];
    i += 1;
  }
  return out;
}

function startsWithIgnoreCase(text: string, at: number, needle: string): boolean {
  return text.slice(at, at + needle.length).toLowerCase() === needle;
}

/** Index of the lower-case `needle` in `text` from `from`, ignoring case, or -1. */
function indexOfIgnoreCase(text: string, needle: string, from: number): number {
  for (let i = from; i + needle.length <= text.length; i++) {
    if (startsWithIgnoreCase(text, i, needle)) return i;
  }
  return -1;
}
