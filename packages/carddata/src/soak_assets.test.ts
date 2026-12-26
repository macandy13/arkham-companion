import { describe, expect, it } from 'vitest';
import { buildSoakAssets } from './soak_asset_parsing';

// Hand-written fake data – never real card text.
const rawCard = (overrides: Record<string, unknown>) => ({
  name: 'Fake Card',
  pack_code: 'old_core',
  position: 1,
  ...overrides,
});

const fakeHound = rawCard({
  code: '9021',
  name: 'Fake Hound',
  type_code: 'asset',
  traits: 'Ally. Creature.',
  health: 3,
  sanity: 1,
  xp: 0,
  imagesrc: '/bundles/cards/9021.png',
});

describe('buildSoakAssets', () => {
  it('keeps an ally with its health, sanity, level and picture', () => {
    expect(buildSoakAssets([fakeHound])).toEqual([
      {
        code: '9021',
        name: 'Fake Hound',
        traits: ['Ally', 'Creature'],
        health: 3,
        sanity: 1,
        xp: 0,
        imageSrc: '/bundles/cards/9021.png',
      },
    ]);
  });

  it('keeps an armor with health and no sanity, at its level', () => {
    const fakeVest = rawCard({
      code: '9094',
      name: 'Fake Vest',
      type_code: 'asset',
      health: 4,
      xp: 3,
    });

    expect(buildSoakAssets([fakeVest])).toEqual([
      { code: '9094', name: 'Fake Vest', traits: [], health: 4, xp: 3 },
    ]);
  });

  it.each([
    ['an asset with neither health nor sanity', { code: '9030', type_code: 'asset', xp: 0 }],
    [
      'a story asset of an encounter set',
      { code: '9040', type_code: 'asset', health: 3, encounter_code: 'fake_set' },
    ],
    [
      'a reprint',
      { code: '9121', type_code: 'asset', health: 3, sanity: 1, duplicate_of_code: '9021' },
    ],
    ['an enemy with health', { code: '9050', type_code: 'enemy', health: 3 }],
  ])('leaves out %s', (_what, card) => {
    expect(buildSoakAssets([rawCard(card)])).toEqual([]);
  });

  it('sorts the assets by code', () => {
    const fakeCop = rawCard({
      code: '9018',
      name: 'Fake Cop',
      type_code: 'asset',
      health: 2,
      sanity: 2,
    });

    expect(buildSoakAssets([fakeHound, fakeCop]).map((asset) => asset.code)).toEqual([
      '9018',
      '9021',
    ]);
  });
});
