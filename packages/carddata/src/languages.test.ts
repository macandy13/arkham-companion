import { describe, expect, it } from 'vitest';
import { arkhamDbCardPage, arkhamDbHost, isCardLanguage } from './languages';

describe('card languages', () => {
  it.each([
    { lang: 'en', host: 'https://arkhamdb.com' },
    { lang: 'de', host: 'https://de.arkhamdb.com' },
    { lang: 'fr', host: 'https://fr.arkhamdb.com' },
  ] as const)('serves $lang cards from $host', ({ lang, host }) => {
    expect(arkhamDbHost(lang)).toBe(host);
  });

  it.each([
    { lang: 'en', page: 'https://arkhamdb.com/card/01108' },
    { lang: 'de', page: 'https://de.arkhamdb.com/card/01108' },
  ] as const)('links card 01108 to its page on the $lang site: $page', ({ lang, page }) => {
    expect(arkhamDbCardPage('01108', lang)).toBe(page);
  });

  it.each([
    { value: 'ko', known: true },
    { value: 'nl', known: false },
  ])('knows $value as a card language: $known', ({ value, known }) => {
    expect(isCardLanguage(value)).toBe(known);
  });
});
