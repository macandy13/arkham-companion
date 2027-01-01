import { describe, expect, it } from 'vitest';
import {
  atLocation,
  boardView,
  cardDbWith,
  dealDamageTo,
  emptyState,
  execute,
  explore,
  explorationDeck,
  instanceId,
  investigatorId,
  nextToDeck,
  PlayTable,
  placeLocation,
  placeTokens,
  scenario,
  scenarioDeck,
  type Command,
  type GameState,
} from '@arkham/engine';
import {
  answer,
  copiesOf,
  daisyMember,
  makeCampaignLog,
  namesIn,
  rolandMember,
  stateAfter,
} from '@arkham/engine/test/utils';
import {
  HEART_OF_THE_ELDERS_CODES,
  PILLARS_OF_JUDGMENT,
  RETURN_TO_HEART_OF_THE_ELDERS_PART_ONE_CODES,
  returnToHeartOfTheEldersPartOne,
  returnToHeartOfTheEldersPartOneCards,
} from '../index';
import { daisyWalker, rolandBanks, zealotInvestigatorCards } from '../investigators';
import { RETURN_TO_THE_FORGOTTEN_AGE_SUPPLIES } from '../the_forgotten_age/supplies';

const ctx = {
  cards: cardDbWith(returnToHeartOfTheEldersPartOneCards, zealotInvestigatorCards),
  scenario: returnToHeartOfTheEldersPartOne,
};
const original = HEART_OF_THE_ELDERS_CODES;
const returnTo = RETURN_TO_HEART_OF_THE_ELDERS_PART_ONE_CODES;
const roland = investigatorId('roland');
const daisy = investigatorId('daisy');
const investigators = [
  { id: roland, code: rolandBanks.code },
  { id: daisy, code: daisyWalker.code },
];
const exploration = scenarioDeck(explorationDeck);
const encounterDeck = { kind: 'encounterDeck' } as const;
const mouth = instanceId(`${original.mouthOfKnYan}#1`);

/** The choice of a standalone game that no path is known, so no pillar token waits. */
const noPathKnown = {
  'scenario.heartOfTheEldersPartOne.setup.pathsKnown':
    'scenario.heartOfTheEldersPartOne.setup.pathsKnown0',
};

/** Roland's and Daisy's standalone game with `seed`, each by-hand setup line marked done. */
function started(seed = 1): GameState {
  const setup = scenario.compileSetup(ctx, {
    seed,
    difficulty: 'standard',
    investigators,
    choices: noPathKnown,
  });
  return stateAfter(
    ctx,
    execute(ctx, emptyState(), setup).state,
    ...(setup.byHand ?? []).map((key) => answer(`setupByHand:${key}`, 'done')),
  );
}

const pairs = [
  ['Rope Bridge', 'Waterfall'],
  ["Serpent's Haven", 'Trail of the Dead'],
  ['Path of Thorns', 'Riverside Temple'],
  ['Circuitous Trail', 'Cloud Forest'],
];
const ruins = ['Overgrown Ruins', 'Stone Altar', 'Temple of the Fang'];

describe('Return to Heart of the Elders, Part 1 setup', () => {
  it.each([1, 2, 3])(
    'builds the exploration deck of River Canyon, Time-Wracked Woods, one location of each pair and one Ruins, no treachery (seed %i)',
    (seed) => {
      const deck = namesIn(ctx.cards, started(seed), exploration);

      expect(deck).toHaveLength(7);
      expect(deck).toContain('River Canyon');
      expect(deck).toContain('Time-Wracked Woods');
      for (const pair of pairs)
        expect(
          deck.filter((name) => pair.includes(name)),
          pair.join(' or '),
        ).toHaveLength(1);
      expect(deck.filter((name) => ruins.includes(name))).toHaveLength(1);
    },
  );

  it('picks the new Jungle location of a pair in some games and the original in others', () => {
    const decks = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) =>
      namesIn(ctx.cards, started(seed), exploration),
    );

    expect(decks.some((deck) => deck.includes('Waterfall'))).toBe(true);
    expect(decks.some((deck) => deck.includes('Rope Bridge'))).toBe(true);
  });

  it('starts the act deck with the new act 1, A Familiar Pattern, before act 2', () => {
    expect(namesIn(ctx.cards, started(), { kind: 'actDeck' })).toEqual([
      'A Familiar Pattern',
      'Opening the Maw',
    ]);
  });

  it('sets aside the new Winged Serpent in place of the original, with the four Poisoned weaknesses', () => {
    const state = started();

    expect(namesIn(ctx.cards, state, { kind: 'setAside' }).sort()).toEqual([
      'Poisoned',
      'Poisoned',
      'Poisoned',
      'Poisoned',
      'The Winged Serpent',
    ]);
    expect(state.cards[instanceId(`${returnTo.theWingedSerpent}#1`)]?.zone).toEqual({
      kind: 'setAside',
    });
  });

  it('shuffles the two Feathered Serpents, the Doomed Expedition and every copy of the treacheries the original exploration deck took into the encounter deck', () => {
    const deck = namesIn(ctx.cards, started(), encounterDeck);

    expect(copiesOf(deck, 'Feathered Serpent')).toBe(2);
    expect(copiesOf(deck, 'Best-Laid Plans')).toBe(3);
    expect(copiesOf(deck, 'Pitfall')).toBe(3);
    expect(copiesOf(deck, 'Ants!')).toBe(3);
    expect(copiesOf(deck, 'The Winged Serpent')).toBe(0);
  });

  it('keeps the Return to scenario card next to the agenda deck, everyone at the Mouth of K’n-yan', () => {
    const state = started();

    expect(namesIn(ctx.cards, state, nextToDeck('agenda'))).toEqual([
      'Return to Heart of the Elders, Part 1',
    ]);
    expect(state.investigators.map(({ locationId }) => locationId)).toEqual([mouth, mouth]);
  });
});

describe('Return to Heart of the Elders, Part 1 act 1, A Familiar Pattern', () => {
  const theWingedSerpent = instanceId(`${returnTo.theWingedSerpent}#1`);

  it('turns over into the new Winged Serpent at the Mouth of K’n-yan', () => {
    const state = stateAfter(ctx, started(), { type: 'Advance', deck: 'act' });

    expect(state.cards[theWingedSerpent]?.zone).toEqual(atLocation(mouth));
    expect(state.cards[instanceId(`${returnTo.aFamiliarPattern}#1`)]?.zone).toEqual({
      kind: 'outOfGame',
    });
  });

  it('leaves the new Winged Serpent at the Mouth after 8 damage, as it cannot be defeated', () => {
    const state = stateAfter(
      ctx,
      started(),
      { type: 'Advance', deck: 'act' },
      dealDamageTo(theWingedSerpent, 8),
    );

    expect(state.cards[theWingedSerpent]?.zone).toEqual(atLocation(mouth));
  });

  it.each<{ after: string; command: Command; damage: number; exhausted: boolean }>([
    {
      after: 'a fifth damage',
      command: dealDamageTo(theWingedSerpent, 1),
      damage: 0,
      exhausted: true,
    },
    {
      after: 'a pillar token on the Mouth',
      command: placeTokens(mouth, 'resource', 1),
      damage: 0,
      exhausted: true,
    },
    {
      after: 'a clue on the Mouth',
      command: placeTokens(mouth, 'clue', 1),
      damage: 4,
      exhausted: false,
    },
  ])(
    'leaves the new Winged Serpent, which had 4 damage, with $damage damage and exhausted: $exhausted after $after',
    ({ command, damage, exhausted }) => {
      const state = stateAfter(
        ctx,
        started(),
        { type: 'Advance', deck: 'act' },
        dealDamageTo(theWingedSerpent, 4),
        command,
      );

      expect(state.cards[theWingedSerpent]?.tokens.damage ?? 0).toBe(damage);
      expect(state.cards[theWingedSerpent]?.exhausted).toBe(exhausted);
    },
  );
});

describe('Return to Heart of the Elders, Part 1 The Winged Serpent, through a round', () => {
  const theWingedSerpent = instanceId(`${returnTo.theWingedSerpent}#1`);

  it.each<{ after: string; command: Command }>([
    { after: '5 damage', command: dealDamageTo(theWingedSerpent, 5) },
    { after: 'a pillar token on the Mouth', command: placeTokens(mouth, 'resource', 1) },
  ])('stays exhausted through the upkeep phase of the round that saw $after', ({ command }) => {
    const table = PlayTable.setUp(ctx, {
      seed: 1,
      difficulty: 'standard',
      investigators,
      choices: noPathKnown,
    });
    const byHand = table.state.pending.map(({ id }) => id);
    for (const id of byHand) table.play(answer(id, 'done'));
    table.play({ type: 'Advance', deck: 'act' });
    table.nextPhase();
    table.play(command);

    for (const investigator of [roland, daisy]) {
      table.startTurn(investigator);
      table.endTurn(investigator);
    }
    while (table.state.meta.round === 1) table.nextPhase();

    expect(table.state.cards[theWingedSerpent]?.exhausted).toBe(true);
  });
});

describe('Return to Heart of the Elders, Part 1 Feathered Serpent', () => {
  it.each([0, 2, 5])(
    'has a fight of %i with that many pillar tokens on the Mouth of K’n-yan',
    (pillars) => {
      const featheredSerpent = instanceId(`${returnTo.featheredSerpent}#1`);
      const state = stateAfter(
        ctx,
        started(),
        ...(pillars === 0 ? [] : [placeTokens(mouth, 'resource', pillars)]),
        { type: 'SpawnEnemy', enemyId: featheredSerpent, at: mouth },
        answer(`engage:${featheredSerpent}`, roland),
      );

      expect(boardView(ctx, state).enemyStats(featheredSerpent).fight).toBe(pillars);
    },
  );
});

describe('Return to Heart of the Elders, Part 1 Feathered Serpent’s keywords', () => {
  const featheredSerpent = instanceId(`${returnTo.featheredSerpent}#1`);

  it.each([
    { pillars: 2, keywords: [] },
    { pillars: 3, keywords: ['alert', 'hunter'] },
  ])(
    'are its own $keywords with $pillars pillar tokens on the Mouth of K’n-yan',
    ({ pillars, keywords }) => {
      const state = stateAfter(
        ctx,
        started(),
        placeTokens(mouth, 'resource', pillars),
        { type: 'SpawnEnemy', enemyId: featheredSerpent, at: mouth },
        answer(`engage:${featheredSerpent}`, roland),
      );

      expect(
        boardView(ctx, state)
          .enemyStats(featheredSerpent)
          .keywords.map(({ name }) => name),
      ).toEqual(keywords);
    },
  );
});

describe('Return to Heart of the Elders, Part 1 Feathered Serpent’s scepter evade', () => {
  const featheredSerpent = instanceId(`${returnTo.featheredSerpent}#1`);
  const secondSerpent = instanceId(`${returnTo.featheredSerpent}#2`);
  /**
   * A campaign game in which only `carrier` has the mysterious scepter, on Roland's turn: one
   * Feathered Serpent is engaged with him, the other with Daisy, both at the Mouth of K'n-yan.
   */
  const serpentsAtTheMouth = (carrier: 'Roland' | 'Daisy') => {
    const scepter = { supplies: { [RETURN_TO_THE_FORGOTTEN_AGE_SUPPLIES.mysteriousScepter]: 1 } };
    const setup = scenario.compileSetup(ctx, {
      seed: 1,
      investigators,
      campaign: makeCampaignLog({
        investigators: [
          { ...rolandMember, ...(carrier === 'Roland' && scepter) },
          { ...daisyMember, ...(carrier === 'Daisy' && scepter) },
        ],
        scenarioIds: [returnToHeartOfTheEldersPartOne.id],
      }),
    });
    const table = PlayTable.from(ctx, setup);
    for (const key of setup.byHand ?? []) table.play(answer(`setupByHand:${key}`, 'done'));
    table.play({ type: 'SpawnEnemy', enemyId: featheredSerpent, at: mouth });
    table.play(answer(`engage:${featheredSerpent}`, roland));
    table.play({ type: 'SpawnEnemy', enemyId: secondSerpent, at: mouth });
    table.play(answer(`engage:${secondSerpent}`, daisy));
    table.nextPhase();
    table.startTurn(roland);
    return table;
  };

  it('has Roland evade it with his scepter and deals its 1 damage to the other serpent, no attack of opportunity', () => {
    const table = serpentsAtTheMouth('Roland');

    table.useCardAction(roland, featheredSerpent);

    expect(table.state.cards[featheredSerpent]).toMatchObject({
      zone: atLocation(mouth),
      exhausted: true,
    });
    expect(table.state.cards[secondSerpent]?.tokens).toEqual({ damage: 1 });
    expect(table.board.investigator(roland)).toMatchObject({ damage: 0, actions: 2 });
    expect(table.state.pending).toEqual([]);
  });

  it('has Daisy, not Roland, the lead, choose who takes its damage among the enemies at its location', () => {
    const basilisk = instanceId(`${original.basilisk}#1`);
    const wingedSerpent = instanceId(`${returnTo.theWingedSerpent}#1`);
    const woods = instanceId(`${original.timeWrackedWoods}#1`);
    const table = serpentsAtTheMouth('Daisy');
    table.play({ type: 'SpawnEnemy', enemyId: basilisk, at: mouth });
    table.play(answer(`engage:${basilisk}`, roland));
    table.play(placeLocation(woods, PILLARS_OF_JUDGMENT, { column: 0, row: 4 }));
    table.play({ type: 'SpawnEnemy', enemyId: wingedSerpent, at: woods });
    table.endTurn(roland);
    table.startTurn(daisy);

    table.useCardAction(daisy, secondSerpent);

    expect(table.state.pending).toMatchObject([
      {
        decider: { kind: 'investigator', investigatorId: daisy },
        options: [{ target: basilisk }, { target: featheredSerpent }],
      },
    ]);
    table.play(answer(table.state.pending[0]?.id ?? '', basilisk));
    expect(table.state.cards[basilisk]?.tokens).toEqual({ damage: 1 });
    expect(table.state.cards[featheredSerpent]?.tokens.damage).toBeUndefined();
  });

  it('is not offered to Roland when only Daisy, beside him, has the scepter', () => {
    const table = serpentsAtTheMouth('Daisy');

    expect(table.board.cardAction(roland, featheredSerpent, 0)).toBeUndefined();
  });
});

describe('Return to Heart of the Elders, Part 1 after a successful exploration', () => {
  it('shuffles the top encounter card into the exploration deck once the found location is in play', () => {
    const state = started();
    const encounterBefore = namesIn(ctx.cards, state, encounterDeck);

    const explored = stateAfter(ctx, state, explore(roland, explorationDeck));
    const [found] = Object.values(explored.cards).filter(({ exploredBy }) => exploredBy === roland);
    const after = stateAfter(
      ctx,
      explored,
      placeLocation(found!.id, PILLARS_OF_JUDGMENT, { column: 0, row: 4 }),
    );

    expect(namesIn(ctx.cards, after, exploration)).toHaveLength(7);
    expect(namesIn(ctx.cards, after, exploration)).toContain(encounterBefore[0]);
    expect(namesIn(ctx.cards, after, encounterDeck)).toEqual(encounterBefore.slice(1));
  });
});
