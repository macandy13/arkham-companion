import { describe, expect, it } from 'vitest';
import {
  camelCaseToWords,
  capitalise,
  commonWordPrefix,
  containsIgnoringCase,
  countOf,
  escapeHtml,
  escapeRegExp,
  fileStem,
  numberedDuplicates,
  sentences,
  stripTrailingDot,
  withoutTrailing,
} from './index';

describe('sentences', () => {
  it.each([
    { name: 'ends each word with a full stop', words: ['Curse', 'Omen'], expected: 'Curse. Omen.' },
    { name: 'ends a single word', words: ['Ghoul'], expected: 'Ghoul.' },
    { name: 'gives nothing for no words', words: [], expected: '' },
  ])('$name', ({ words, expected }) => {
    expect(sentences(words)).toBe(expected);
  });
});

describe('camelCaseToWords', () => {
  it.each([
    { name: 'splits at each capital', text: 'chooseHunterOrder', expected: 'choose hunter order' },
    { name: 'keeps a single word', text: 'yes', expected: 'yes' },
    { name: 'lower-cases a leading capital', text: 'Yes', expected: 'yes' },
    { name: 'keeps an empty string', text: '', expected: '' },
  ])('$name', ({ text, expected }) => {
    expect(camelCaseToWords(text)).toEqual(expected);
  });
});

describe('stripTrailingDot', () => {
  it.each([
    { name: 'removes a trailing dot', text: 'Attic.', expected: 'Attic' },
    { name: 'removes only one of several trailing dots', text: 'Wait..', expected: 'Wait.' },
    { name: 'keeps a dot inside the text', text: 'St. Mary', expected: 'St. Mary' },
    { name: 'keeps text without a dot', text: 'Attic', expected: 'Attic' },
    { name: 'keeps whitespace after the dot', text: 'Attic. ', expected: 'Attic. ' },
    { name: 'keeps case', text: 'ATTIC.', expected: 'ATTIC' },
    { name: 'turns a lone dot into an empty string', text: '.', expected: '' },
    { name: 'keeps an empty string', text: '', expected: '' },
  ])('$name', ({ text, expected }) => {
    expect(stripTrailingDot(text)).toEqual(expected);
  });
});

describe('escapeRegExp', () => {
  it.each([
    ['a host', 'https://arkhamdb.com', 'https://arkhamdbXcom'],
    ['a base path', '/arkham-companion/', '/arkham-companion'],
    ['every special character', '.*+?^${}()|[]\\', ''],
  ])('matches %s literally: %s', (_, text, lookAlike) => {
    const pattern = new RegExp(`^${escapeRegExp(text)}$`);
    expect(pattern.test(text)).toBe(true);
    expect(pattern.test(lookAlike)).toBe(false);
  });
});

describe('numberedDuplicates', () => {
  it.each([
    {
      name: 'numbers each copy of a repeated text in order',
      texts: ['Cellar', 'Hallway', 'Cellar'],
      expected: ['Cellar 1', 'Hallway', 'Cellar 2'],
    },
    {
      name: 'keeps texts that occur once',
      texts: ['Attic', 'Cellar'],
      expected: ['Attic', 'Cellar'],
    },
    {
      name: 'numbers each repeated text on its own',
      texts: ['Ghoul', 'Rat', 'Ghoul', 'Rat'],
      expected: ['Ghoul 1', 'Rat 1', 'Ghoul 2', 'Rat 2'],
    },
    { name: 'keeps an empty list', texts: [], expected: [] },
  ])('$name', ({ texts, expected }) => {
    expect(numberedDuplicates(texts)).toEqual(expected);
  });
});

describe('commonWordPrefix', () => {
  it.each([
    {
      name: 'keeps the words both start with',
      a: 'Edge of the Earth Campaign Expansion',
      b: 'Edge of the Earth Investigator Expansion',
      expected: 'Edge of the Earth',
    },
    {
      name: 'keeps all of a text the other starts with',
      a: 'The Dunwich Legacy',
      b: 'The Dunwich Legacy Investigator Expansion',
      expected: 'The Dunwich Legacy',
    },
    {
      name: 'gives nothing when the first words differ',
      a: 'Core Set',
      b: 'Revised Core Set',
      expected: '',
    },
    {
      name: 'compares whole words, not letters',
      a: 'Return to Dunwich',
      b: 'Return tomorrow',
      expected: 'Return',
    },
  ])('$name', ({ a, b, expected }) => {
    expect(commonWordPrefix(a, b)).toBe(expected);
  });
});

describe('withoutTrailing', () => {
  it.each([
    {
      name: 'drops the given characters at the end',
      text: 'Am Rande der Welt –',
      expected: 'Am Rande der Welt',
    },
    { name: 'keeps them anywhere else', text: '– Name: Sub', expected: '– Name: Sub' },
    { name: 'can leave nothing', text: ' – ', expected: '' },
  ])('$name', ({ text, expected }) => {
    expect(withoutTrailing(text, ' –:')).toBe(expected);
  });
});

describe('fileStem', () => {
  it.each([
    { name: 'joins words with dashes', text: 'The Gathering', expected: 'The-Gathering' },
    {
      name: 'turns a slash and a colon into dashes',
      text: 'Night of the Zealot: 1/3',
      expected: 'Night-of-the-Zealot-1-3',
    },
    { name: 'drops dashes at either end', text: '  (Roland) ', expected: 'Roland' },
    {
      name: 'keeps letters beyond ASCII',
      text: 'Rückkehr nach Arkham',
      expected: 'Rückkehr-nach-Arkham',
    },
    {
      name: 'turns a long run of dashes into one',
      text: `A${'-'.repeat(100_000)}B`,
      expected: 'A-B',
    },
    { name: 'gives the fallback when no letter or digit is left', text: '?!', expected: 'game' },
  ])('$name', ({ text, expected }) => {
    expect(fileStem(text, 'game')).toBe(expected);
  });
});

describe('containsIgnoringCase', () => {
  it.each([
    { text: 'Roland Banks', search: 'banks', contains: true },
    { text: 'Roland Banks', search: '  ROLAND ', contains: true },
    { text: 'Roland Banks', search: '', contains: true },
    { text: 'Roland Banks', search: 'daisy', contains: false },
  ])('$text contains "$search": $contains', ({ text, search, contains }) => {
    expect(containsIgnoringCase(text, search)).toBe(contains);
  });
});

describe('capitalise', () => {
  it.each([
    { name: 'raises the first letter', text: 'desktop', expected: 'Desktop' },
    { name: 'keeps a capital', text: 'Phone', expected: 'Phone' },
    { name: 'keeps an empty string', text: '', expected: '' },
  ])('$name', ({ text, expected }) => {
    expect(capitalise(text)).toBe(expected);
  });
});

describe('escapeHtml', () => {
  it('escapes markup and double quotes', () => {
    expect(escapeHtml('<a href="x">&</a>')).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;');
  });
});

describe('countOf', () => {
  it.each([
    { count: 0, expected: '0 flows' },
    { count: 1, expected: '1 flow' },
    { count: 2, expected: '2 flows' },
  ])('counts $count as $expected', ({ count, expected }) => {
    expect(countOf(count, 'flow')).toBe(expected);
  });
});
