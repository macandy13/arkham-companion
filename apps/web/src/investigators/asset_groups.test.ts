import { describe, expect, it } from 'vitest';
import { toCardCode, type SoakAssetDef } from '@arkham/carddata';
import { assetGroups } from './asset_groups';

/** An asset of the catalog by name, traits and level; its health doesn't matter to the groups. */
const asset = (name: string, traits: string[], xp = 0): SoakAssetDef => ({
  code: toCardCode(`${name}_${xp}`),
  name,
  traits,
  health: 1,
  xp,
});

const fakeHound = asset('Fake Hound', ['Ally', 'Creature']);
const fakeCopLevel2 = asset('Fake Cop', ['Ally', 'Police'], 2);
const fakeCop = asset('Fake Cop', ['Ally', 'Police']);
const fakeVest = asset('Fake Vest', ['Item', 'Armor']);

describe('assetGroups', () => {
  it('lists the allies first, by name and then level, and the other assets after them', () => {
    expect(assetGroups([fakeVest, fakeHound, fakeCopLevel2, fakeCop], '')).toEqual([
      { group: 'allies', cards: [fakeCop, fakeCopLevel2, fakeHound] },
      { group: 'others', cards: [fakeVest] },
    ]);
  });

  it('keeps the assets whose name holds the search, in any case, and leaves out an empty group', () => {
    expect(assetGroups([fakeVest, fakeHound, fakeCop], 'HOU')).toEqual([
      { group: 'allies', cards: [fakeHound] },
    ]);
  });
});
