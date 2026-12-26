import { describe, expect, it } from 'vitest';
import { toCardCode, type CardCatalog } from '@arkham/carddata';
import { cardImagePath, fixed, trait } from '@arkham/engine';
import { catalogSoakAssetCards, soakAssetCardStats } from './soakAssetCards';

describe('soakAssetCardStats', () => {
  it('gives the Fake Hound ally its health, sanity, traits and picture as a player asset', () => {
    const hound = soakAssetCardStats({
      code: toCardCode('9021'),
      name: 'Fake Hound',
      traits: ['Ally', 'Creature'],
      health: 3,
      sanity: 1,
      xp: 0,
      imageSrc: '/bundles/cards/9021.png',
    });

    expect(hound).toEqual({
      code: '9021',
      name: 'Fake Hound',
      typeCode: 'asset',
      traits: [trait('Ally'), trait('Creature')],
      health: fixed(3),
      sanity: 1,
      imageSrc: cardImagePath('/bundles/cards/9021.png'),
    });
  });

  it('gives the Fake Vest health and no sanity', () => {
    const vest = soakAssetCardStats({
      code: toCardCode('9094'),
      name: 'Fake Vest',
      traits: ['Item', 'Armor'],
      health: 4,
      xp: 3,
    });

    expect(vest).not.toHaveProperty('sanity');
    expect(vest.health).toEqual(fixed(4));
  });
});

describe('catalogSoakAssetCards', () => {
  it('adds nothing from a catalog cached before it held the assets', () => {
    const oldCatalog: CardCatalog = { investigators: [], packs: [] };

    expect(catalogSoakAssetCards(oldCatalog)).toEqual([]);
  });
});
