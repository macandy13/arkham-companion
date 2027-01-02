import { describe, expect, it } from 'vitest';
import {
  cardCode,
  cardImagePath,
  decisionId,
  encounterSetCode,
  fixed,
  perInvestigator,
} from '@arkham/engine';
import { decisionTextKey, setBuilders } from './card_builders';

describe('treachery', () => {
  it('marks a treachery the game does not run as done by hand', () => {
    const stats = setBuilders(encounterSetCode('test_set')).treachery({
      code: '90001',
      name: 'Plain Treachery',
      traits: [],
      quantity: 1,
      byHand: true,
    });

    expect(stats.byHand).toBe(true);
  });
});

describe('setBuilders', () => {
  const build = setBuilders(encounterSetCode('own_set'), 'jpg');

  it('gives a card the scenario set and picture format when it names neither', () => {
    const stats = build.treachery({
      code: '90001',
      name: 'Plain Treachery',
      traits: [],
      quantity: 1,
    });

    expect(stats.encounterCode).toBe(encounterSetCode('own_set'));
    expect(stats.imageSrc).toBe(cardImagePath('/bundles/cards/90001.jpg'));
  });

  it('keeps the set a card of a shared set names', () => {
    const stats = build.treachery({
      code: '90002',
      name: 'Shared Treachery',
      set: encounterSetCode('shared_set'),
      traits: [],
      quantity: 1,
    });

    expect(stats.encounterCode).toBe(encounterSetCode('shared_set'));
  });

  it('falls back to PNG pictures when the set gives no format', () => {
    const stats = setBuilders(encounterSetCode('own_set')).agenda({
      code: '90003',
      name: 'Plain Agenda',
      stage: 1,
      doom: 4,
    });

    expect(stats.imageSrc).toBe(cardImagePath('/bundles/cards/90003.png'));
  });

  it.each([
    { what: 'a location with an unrevealed side', singleSided: undefined, back: '90004b.jpg' },
    { what: 'a single-sided location', singleSided: true, back: undefined },
  ] as const)('gives $what the back picture $back', ({ singleSided, back }) => {
    const stats = build.location({
      code: '90004',
      name: 'Jungle Path',
      shroud: 2,
      cluesPerInvestigator: 1,
      ...(singleSided ? { singleSided } : {}),
    });

    expect(stats.backImageSrc).toBe(back && cardImagePath(`/bundles/cards/${back}`));
  });

  it.each([
    {
      type: 'an act',
      stats: build.act({ code: '90006a', name: 'Plain Act', stage: 1, reverseCard: '90006b' }),
    },
    {
      type: 'an agenda',
      stats: build.agenda({
        code: '90006a',
        name: 'Plain Agenda',
        stage: 1,
        reverseCard: '90006b',
      }),
    },
  ])(
    "shows $type printed with a card of its own on its back with that card's picture",
    ({ stats }) => {
      expect(stats.reverseCard).toBe(cardCode('90006b'));
      expect(stats.backImageSrc).toBe(cardImagePath('/bundles/cards/90006b.jpg'));
    },
  );
});

describe('act', () => {
  const build = setBuilders(encounterSetCode('own_set'));

  it.each([
    {
      printed: '2 per investigator',
      threshold: { cluesPerInvestigator: 2 },
      clues: perInvestigator(2),
    },
    { printed: 'a plain 2', threshold: { clues: 2 }, clues: fixed(2) },
  ] as const)('spends $printed clues as a group to advance', ({ threshold, clues }) => {
    const stats = build.act({ code: '90005', name: 'Plain Act', stage: 1, ...threshold });

    expect(stats.advance).toEqual({ kind: 'spendClues', clues });
  });
});

describe('decisionTextKey', () => {
  it('keeps a decision’s texts under scenario.<decision id>', () => {
    expect(decisionTextKey(decisionId('queenOfAsh.ashenRebirth'))).toBe(
      'scenario.queenOfAsh.ashenRebirth',
    );
  });
});
