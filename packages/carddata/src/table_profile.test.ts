import { describe, expect, it } from 'vitest';
import { tableProfileOf } from './table_profile';

describe('tableProfileOf', () => {
  it('lists the search target most cards ask for first, both sides counted', () => {
    const profile = tableProfileOf([
      { text: 'Search the encounter deck for Ghoul Priest and spawn it here.' },
      { text: 'If you fail, search the encounter deck for a [[Ghoul]] enemy and draw it.' },
      {
        text: 'Gain 2 resources.',
        backText: 'Search the encounter deck and discard pile for a [[Ghoul]] enemy.',
      },
    ]);

    expect(profile.searches).toEqual([
      { kind: 'trait', trait: 'Ghoul', type: 'enemy' },
      { kind: 'name', name: 'Ghoul Priest' },
    ]);
  });

  it('keeps the order the cards come in for targets asked for equally often', () => {
    const profile = tableProfileOf([
      { text: 'Search the encounter deck for a [[Cultist]] enemy and draw it.' },
      { text: 'Search the encounter deck for a [[Monster]] enemy and draw it.' },
    ]);

    expect(profile.searches).toEqual([
      { kind: 'trait', trait: 'Cultist', type: 'enemy' },
      { kind: 'trait', trait: 'Monster', type: 'enemy' },
    ]);
  });

  it('counts a card once when both its sides ask for the same target', () => {
    const profile = tableProfileOf([
      {
        text: 'Search the encounter deck for a [[Cultist]] enemy.',
        backText: 'Search the encounter deck for a [[Cultist]] enemy.',
      },
      { text: 'Search the encounter deck for Ghoul Priest.' },
      { text: 'Search the encounter deck for Ghoul Priest.' },
    ]);

    expect(profile.searches).toEqual([
      { kind: 'name', name: 'Ghoul Priest' },
      { kind: 'trait', trait: 'Cultist', type: 'enemy' },
    ]);
  });

  it('asks for nothing when no card searches the encounter deck', () => {
    const profile = tableProfileOf([{ text: 'Investigate. You get +2 [intellect].' }, {}]);

    expect(profile.searches).toEqual([]);
  });

  it('collects the places by the act or agenda that any card puts cards', () => {
    const profile = tableProfileOf([
      { text: 'Put this card into play next to the agenda deck.' },
      { text: 'Gain 1 resource.', backText: 'Place it beneath the act deck.' },
    ]);

    expect(profile.moves).toEqual(new Set(['nextToAgenda', 'beneathAct']));
  });

  it('collects the tokens its cards place on enemies and on locations', () => {
    const profile = tableProfileOf([
      { text: 'Place 1 clue on the attacked enemy.' },
      { text: 'Place 1 damage on each [[Cairo]] location.' },
    ]);

    expect(profile.tokens).toEqual({ enemy: new Set(['clue']), location: new Set(['damage']) });
  });

  it('lists the moments at least two lines wait for, the most printed first', () => {
    const profile = tableProfileOf([
      { text: '<b>Forced</b> – At the end of the round: Discard this card.' },
      {
        text: '<b>Forced</b> – At the end of the enemy phase: Ready this enemy.\n<b>Forced</b> – At the end of the round: Place 1 doom on it.',
      },
      { text: '<b>Forced</b> – At the end of the enemy phase: Take 1 horror.' },
      { text: 'At the end of the round: Gain 1 resource.' },
      { text: '<b>Forced</b> – When your turn begins: Lose 1 resource.' },
    ]);

    expect(profile.triggers).toEqual([{ on: 'roundEnds' }, { on: 'phaseEnds', phase: 'enemy' }]);
  });
});
