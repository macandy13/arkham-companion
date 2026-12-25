import { describe, expect, it } from 'vitest';
import { buildCardTexts } from './card_text_parsing';
import { cardTextsOf, sideTextOf } from './card_texts';
import { toCardCode } from './card_code';

describe('buildCardTexts', () => {
  it.each([
    {
      prints: 'text on its front',
      raw: { code: '9201', text: '<b>Revelation</b> - Lose 1 [action].' },
      texts: { text: '<b>Revelation</b> - Lose 1 [action].' },
    },
    {
      prints: 'text on both sides',
      raw: { code: '9201', text: 'Front words.', back_text: 'Back words.' },
      texts: { text: 'Front words.', backText: 'Back words.' },
    },
    {
      prints: 'text on its back only',
      raw: { code: '9201', text: null, back_text: 'Back words.' },
      texts: { backText: 'Back words.' },
    },
    {
      prints: 'only flavour text, as the Study does',
      raw: { code: '9201', text: null, flavor: 'The door to your study has vanished.' },
      texts: { flavor: 'The door to your study has vanished.' },
    },
    {
      prints: 'flavour on its front and game text on its back, as an agenda does',
      raw: { code: '9201', flavor: 'It is late at night.', back_text: 'Take 2 horror.' },
      texts: { flavor: 'It is late at night.', backText: 'Take 2 horror.' },
    },
    {
      prints: 'flavour on its back',
      raw: { code: '9201', back_text: 'Back words.', back_flavor: 'Back flavour.' },
      texts: { backText: 'Back words.', backFlavor: 'Back flavour.' },
    },
  ])('keeps the game text of a card that prints $prints, by its code', ({ raw, texts }) => {
    expect(buildCardTexts([raw])).toEqual({ '9201': texts });
  });

  it('leaves out a card that prints no text, and an entry without a code', () => {
    expect(
      buildCardTexts([{ code: 'textless_card', text: '', flavor: '' }, { text: 'No code.' }]),
    ).toEqual({});
  });

  it('rejects non-array input', () => {
    expect(() => buildCardTexts({})).toThrow();
  });

  it('reads the texts of a card printed on another card’s back', () => {
    const spectralSide = { code: 'haunted_back', text: 'Haunted - Take 1 damage.' };

    expect(buildCardTexts([{ code: 'haunted_front', linked_card: spectralSide }])).toEqual({
      haunted_back: { text: 'Haunted - Take 1 damage.' },
    });
  });
});

describe('cardTextsOf', () => {
  const catalog = {
    investigators: [],
    packs: [],
    cardTexts: { [toCardCode('9201')]: { text: 'Front words.' } },
  };

  it('finds the texts of a card by its code, and nothing for a card without them', () => {
    expect(cardTextsOf(catalog, toCardCode('9201'))).toEqual({ text: 'Front words.' });
    expect(cardTextsOf(catalog, toCardCode('uncatalogued_card'))).toBeUndefined();
  });

  it('finds nothing in a catalog cached before the app kept card texts', () => {
    expect(cardTextsOf({ investigators: [], packs: [] }, toCardCode('9201'))).toBeUndefined();
  });
});

describe('sideTextOf', () => {
  const agenda = {
    flavor: 'It is late at night.',
    backText: 'Take 2 horror.',
    backFlavor: 'You flee the house.',
  };

  it.each([
    { side: 'front', prints: { flavor: 'It is late at night.' } },
    { side: 'back', prints: { text: 'Take 2 horror.', flavor: 'You flee the house.' } },
  ] as const)('reads the game and flavour text the $side prints', ({ side, prints }) => {
    expect(sideTextOf(agenda, side)).toEqual(prints);
  });

  it('reads nothing for a card without texts', () => {
    expect(sideTextOf(undefined, 'front')).toEqual({});
  });
});
