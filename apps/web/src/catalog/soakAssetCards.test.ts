import { describe, expect, it } from 'vitest';
import { toCardCode, type CardCatalog } from '@arkham/carddata';
import { cardImagePath, fixed, trait } from '@arkham/engine';
import { catalogSoakAssetCards, soakAssetCardStats } from './soakAssetCards';

describe('soakAssetCardStats', () => {
  it('gives the Guard Dog its health, sanity, traits and picture as a player asset', () => {
    const guardDog = soakAssetCardStats({
      code: toCardCode('01021'),
      name: 'Guard Dog',
      traits: ['Ally', 'Creature'],
      health: 3,
      sanity: 1,
      xp: 0,
      imageSrc: '/bundles/cards/01021.png',
    });

    expect(guardDog).toEqual({
      code: '01021',
      name: 'Guard Dog',
      typeCode: 'asset',
      traits: [trait('Ally'), trait('Creature')],
      health: fixed(3),
      sanity: 1,
      imageSrc: cardImagePath('/bundles/cards/01021.png'),
    });
  });

  it('gives the Bulletproof Vest health and no sanity', () => {
    const vest = soakAssetCardStats({
      code: toCardCode('01094'),
      name: 'Bulletproof Vest',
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
