import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { KEYWORD_NAMES } from '@arkham/carddata';
import { duplicates } from '@arkham/util';
import { appTexts as appDe } from './de/app';
import { appTexts as appEn } from './en/app';
import { CAMPAIGN_SECTIONS, campaignTexts, resources } from './index';

/** Every key path of a strings object, e.g. `campaignLog.notes`. */
function keys(strings: object, prefix = ''): string[] {
  return Object.entries(strings).flatMap(([key, value]) =>
    typeof value === 'object' ? keys(value as object, `${prefix}${key}.`) : [`${prefix}${key}`],
  );
}

/** The engine's source files, without its tests, which may make up prompts of their own. */
const ENGINE_SOURCE = new URL('../../../../packages/engine/src/', import.meta.url);

/**
 * Every `decision.…` key the engine's code writes whole as a prompt or option label. A key it builds
 * from parts (the cosmos sides, the token holder questions) is left to the tests of its dialog.
 */
function engineDecisionKeys(): string[] {
  const files = readdirSync(ENGINE_SOURCE, { recursive: true, encoding: 'utf8' }).filter(
    (file) => file.endsWith('.ts') && !file.includes('.test'),
  );
  return files.flatMap((file) =>
    [...readFileSync(new URL(file, ENGINE_SOURCE), 'utf8').matchAll(/'(decision\.[\w.]+)'/g)].map(
      (match) => match[1] ?? '',
    ),
  );
}

/** The string at the key path `path` of `strings`, if there is one. */
function stringAt(strings: object, path: string): unknown {
  return path
    .split('.')
    .reduce<unknown>((at, key) => (at as Record<string, unknown> | undefined)?.[key], strings);
}

describe('i18n resources', () => {
  it('de has exactly the keys of en', () => {
    expect(keys(resources.de).sort()).toEqual(keys(resources.en).sort());
  });

  // Campaign sections are joined one level deep, so a key two campaigns share there would lose one.
  it.each(['en', 'de'] as const)('no two %s campaigns share a key in a section', (language) => {
    const sectionKeys = campaignTexts[language].flatMap((campaign) =>
      CAMPAIGN_SECTIONS.flatMap((section) =>
        Object.keys(campaign[section]).map((key) => `${section}.${key}`),
      ),
    );
    expect(duplicates(sectionKeys)).toEqual([]);
  });

  it.each([
    ['en', appEn],
    ['de', appDe],
  ])('the %s app strings leave the campaign sections to the campaigns', (_language, app) => {
    expect(CAMPAIGN_SECTIONS.filter((section) => section in app)).toEqual([]);
  });

  // A nested game word (`$t(terms.exhaust)`) that names no term would show its key on screen.
  it.each([
    ['en', appEn],
    ['de', appDe],
  ])('every %s game word nested from terms is a term', (_language, app) => {
    const strings = keys(app).map((path) =>
      path.split('.').reduce<unknown>((at, key) => (at as Record<string, unknown>)[key], app),
    );
    const nested = strings.flatMap((text) =>
      [...String(text).matchAll(/\$t\(terms\.(?<term>\w+)\)/g)].flatMap((match) =>
        match.groups?.term === undefined ? [] : [match.groups.term],
      ),
    );
    const terms = Object.keys(app.terms).map((term) => term.replace(/_(one|other)$/, ''));
    expect(nested.filter((term) => !terms.includes(term))).toEqual([]);
    expect(nested.length).toBeGreaterThan(0);
  });

  // The engine's prompts and option labels are keys the play screen translates; a missing one
  // would show its key in a question dialog.
  it('has a string for every decision key the engine writes', () => {
    const written = engineDecisionKeys();
    expect(written.filter((key) => typeof stringAt(appEn, key) !== 'string')).toEqual([]);
    expect(written.length).toBeGreaterThan(0);
  });

  // An enemy card shows each keyword by `keyword.<name>`; a missing one would show its key.
  it('names every keyword the card data reads', () => {
    expect(KEYWORD_NAMES.filter((name) => !(name in appEn.keyword))).toEqual([]);
  });
});
