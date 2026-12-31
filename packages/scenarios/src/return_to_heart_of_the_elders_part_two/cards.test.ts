import { describe, expect, it } from 'vitest';
import {
  blankEnemy,
  blankLocation,
  blankTreachery,
  encounterDiscard,
  explorationDeck,
  instanceId,
  investigatorId,
  newGame,
  PlayTable,
  scenarioDeck,
  type CardCode,
  type InstanceId,
} from '@arkham/engine';
import { cardIn, logCarrying, rejectionOf } from '@arkham/engine/test/utils';
import { HEART_OF_THE_ELDERS_PART_TWO_CODES } from '../heart_of_the_elders/part_two_cards';
import {
  FORGOTTEN_AGE_SUPPLIES,
  RETURN_TO_THE_FORGOTTEN_AGE_SUPPLIES,
} from '../the_forgotten_age/supplies';
import {
  RETURN_TO_HEART_OF_THE_ELDERS_PART_TWO_CODES as codes,
  returnToHeartOfTheEldersPartTwoCards,
} from './cards';

const alice = investigatorId('alice');
const bob = investigatorId('bob');
const camp = instanceId('camp');

/**
 * Alice's turn at the location printed as `code`, which holds `clues`, with bob there too, or at the
 * camp; `carrying` is each one's supplies by the campaign log.
 */
const aliceAt = (
  location: InstanceId,
  code: CardCode,
  {
    clues,
    carrying,
    bobAt = location,
  }: { clues: number; carrying: Parameters<typeof logCarrying>[0]; bobAt?: InstanceId },
) =>
  PlayTable.start(
    newGame()
      .withLocation(location, cardIn(returnToHeartOfTheEldersPartTwoCards, code), {
        revealed: true,
        clues,
      })
      .withLocation(camp, blankLocation('camp'), { revealed: true })
      .withInvestigator(alice, { locationId: location })
      .withInvestigator(bob, { locationId: bobAt })
      .withCampaign(logCarrying(carrying))
      .withTurnOf(alice),
  );

describe('Return to Heart of the Elders, Part 2 card data', () => {
  it.each([
    {
      code: '53049',
      name: "Ruins of K'n-yan",
      symbol: 'triangle',
      connectsTo: ['double_slash', 'circle', 'square'],
    },
    {
      code: '53050',
      name: 'Subterranean Swamp',
      symbol: 'diamond',
      connectsTo: ['double_slash', 'circle', 'moon'],
    },
    {
      code: '53051',
      name: 'Chthonian Depths',
      symbol: 'square',
      connectsTo: ['heart', 'triangle', 'circle'],
    },
    {
      code: '53052',
      name: 'Treacherous Descent',
      symbol: 'moon',
      connectsTo: ['heart', 'diamond', 'circle'],
    },
  ])(
    'gives $name ($code) its symbol $symbol and connections to $connectsTo, as its picture prints them',
    ({ code, symbol, connectsTo }) => {
      const card = cardIn(returnToHeartOfTheEldersPartTwoCards, code);

      expect(card.symbol).toBe(symbol);
      expect(card.connectsTo).toEqual(connectsTo);
    },
  );
});

describe("Ruins of K'n-yan", () => {
  const ruins = instanceId('ruins');
  const { compass } = FORGOTTEN_AGE_SUPPLIES;

  it('has 1 of its 3 clues left after alice, who has a compass, took its action for two actions', () => {
    const table = aliceAt(ruins, codes.ruinsOfKnYan, {
      clues: 3,
      carrying: { alice: [compass], bob: [] },
    });

    table.useCardAction(alice, ruins);

    expect(table.state.cards[ruins]?.tokens.clue).toBe(1);
    expect(table.board.investigator(alice).actions).toBe(1);
  });

  it.each([
    {
      reason: 'while it holds no clue to discover',
      clues: 0,
      carrying: { alice: [compass], bob: [] },
    },
    { reason: 'when only bob has a compass', clues: 3, carrying: { alice: [], bob: [compass] } },
  ])('refuses alice its action $reason', ({ clues, carrying }) => {
    const table = aliceAt(ruins, codes.ruinsOfKnYan, { clues, carrying });

    expect(rejectionOf(() => table.useCardAction(alice, ruins))).toMatchObject({
      code: 'cardActionConditionUnmet',
    });
  });

  it('refuses bob, who has a compass too, its action once alice has taken it', () => {
    const table = aliceAt(ruins, codes.ruinsOfKnYan, {
      clues: 3,
      carrying: { alice: [compass], bob: [compass] },
    });
    table.useCardAction(alice, ruins);
    table.endTurn(alice);
    table.startTurn(bob);

    expect(rejectionOf(() => table.useCardAction(bob, ruins))).toMatchObject({
      code: 'cardActionLimitReached',
    });
  });
});

describe('Subterranean Swamp', () => {
  const swamp = instanceId('swamp');
  const { canteen, pocketknife } = FORGOTTEN_AGE_SUPPLIES;
  const { stickyGoop } = RETURN_TO_THE_FORGOTTEN_AGE_SUPPLIES;

  it('has 1 doom after alice, who has a canteen, used its free action, and the sticky goop is in her supplies', () => {
    const table = aliceAt(swamp, codes.subterraneanSwamp, {
      clues: 0,
      carrying: { alice: [canteen], bob: [] },
    });

    table.useCardAction(alice, swamp);

    expect(table.state.cards[swamp]?.tokens.doom).toBe(1);
    expect(table.state.campaign?.investigators).toMatchObject([
      { name: 'alice', supplies: { [canteen]: 1, [stickyGoop]: 1 } },
      { name: 'bob', supplies: {} },
    ]);
    expect(table.board.investigator(alice).actions).toBe(3);
  });

  it.each([
    { reason: 'while it holds a clue', clues: 1, carrying: { alice: [canteen], bob: [] } },
    { reason: 'when only bob has a canteen', clues: 0, carrying: { alice: [], bob: [canteen] } },
  ])('refuses alice its free action $reason', ({ clues, carrying }) => {
    const table = aliceAt(swamp, codes.subterraneanSwamp, { clues, carrying });

    expect(rejectionOf(() => table.useCardAction(alice, swamp))).toMatchObject({
      code: 'cardActionConditionUnmet',
    });
  });

  it('refuses bob, who has a canteen too, its free action the round after alice used it', () => {
    const table = aliceAt(swamp, codes.subterraneanSwamp, {
      clues: 0,
      carrying: { alice: [canteen], bob: [canteen] },
    });
    table.useCardAction(alice, swamp);
    table.endTurn(alice);
    table.startTurn(bob);
    table.endTurn(bob);
    while (table.state.meta.round === 1 || table.state.meta.phase !== 'investigation')
      table.nextPhase();
    table.startTurn(bob);

    expect(rejectionOf(() => table.useCardAction(bob, swamp))).toMatchObject({
      code: 'cardActionLimitReached',
    });
  });

  it.each([
    {
      carrier: 'she',
      carrying: { alice: [pocketknife], bob: [] },
      actions: 2,
      stillHerTurn: true,
    },
    {
      carrier: 'bob',
      carrying: { alice: [], bob: [pocketknife] },
      actions: 0,
      stillHerTurn: false,
    },
  ])(
    'leaves alice $actions actions after she failed to investigate it when only $carrier has a pocketknife, still her turn: $stillHerTurn',
    ({ carrying, actions, stillHerTurn }) => {
      const table = aliceAt(swamp, codes.subterraneanSwamp, { clues: 1, carrying });

      table.investigate(alice, { result: 'fail' });

      expect(table.state.pending).toEqual([]);
      expect(table.board.investigator(alice).actions).toBe(actions);
      expect(table.board.turn === alice).toBe(stillHerTurn);
    },
  );
});

describe('Chthonian Depths', () => {
  const depths = instanceId('depths');
  const onlyBobHasTorches = { alice: [], bob: [FORGOTTEN_AGE_SUPPLIES.torches] };

  it.each([
    { place: 'there with her', bobAt: depths, doom: 0 },
    { place: 'at the camp', bobAt: camp, doom: 1 },
  ])(
    'has $doom doom after alice discovered its last clue while bob, the only one with torches, is $place',
    ({ bobAt, doom }) => {
      const table = aliceAt(depths, codes.chthonianDepths, {
        clues: 1,
        carrying: onlyBobHasTorches,
        bobAt,
      });

      table.investigate(alice, { result: 'pass' });

      expect(table.state.pending).toEqual([]);
      expect(table.state.cards[depths]?.tokens.doom ?? 0).toBe(doom);
    },
  );

  it('has no doom while a clue is left on it, though nobody there has torches', () => {
    const table = aliceAt(depths, codes.chthonianDepths, {
      clues: 2,
      carrying: onlyBobHasTorches,
      bobAt: camp,
    });

    table.investigate(alice, { result: 'pass' });

    expect(table.state.pending).toEqual([]);
    expect(table.state.cards[depths]?.tokens.doom ?? 0).toBe(0);
  });
});

describe('Treacherous Descent', () => {
  const descent = instanceId('descent');
  const { pickaxe } = FORGOTTEN_AGE_SUPPLIES;

  it('has shroud 2 instead of 6 for the rest of the game after alice, who has a pickaxe, used it twice', () => {
    const table = aliceAt(descent, codes.treacherousDescent, {
      clues: 1,
      carrying: { alice: [pickaxe], bob: [] },
    });
    table.useCardAction(alice, descent);
    table.useCardAction(alice, descent);
    table.endTurn(alice);
    table.startTurn(bob);
    table.endTurn(bob);
    table.nextPhase();
    table.nextPhase();

    expect(table.board.location(descent)).toMatchObject({ shroud: 2, printedShroud: 6 });
  });

  it('refuses alice its action when only bob has a pickaxe', () => {
    const table = aliceAt(descent, codes.treacherousDescent, {
      clues: 1,
      carrying: { alice: [], bob: [pickaxe] },
    });

    expect(rejectionOf(() => table.useCardAction(alice, descent))).toMatchObject({
      code: 'cardActionConditionUnmet',
    });
  });

  it('refuses bob, who has a pickaxe too, a fourth use after alice’s three', () => {
    const table = aliceAt(descent, codes.treacherousDescent, {
      clues: 1,
      carrying: { alice: [pickaxe], bob: [pickaxe] },
    });
    for (let use = 1; use <= 3; use += 1) table.useCardAction(alice, descent);
    table.endTurn(alice);
    table.startTurn(bob);

    expect(rejectionOf(() => table.useCardAction(bob, descent))).toMatchObject({
      code: 'cardActionLimitReached',
    });
  });
});

describe('Return to Heart of the Elders, Part 2’s Mouth of K’n-yan', () => {
  const mouth = instanceId('mouth');
  const trap = instanceId('trap');
  const ghoul = instanceId('ghoul');
  const thirdTrap = instanceId('third_trap');

  it('discards the trap and the ghoul on top of the exploration deck for alice at the camp, who has a map, then shuffles it', () => {
    const table = PlayTable.start(
      newGame()
        .withLocation(
          mouth,
          cardIn(
            returnToHeartOfTheEldersPartTwoCards,
            HEART_OF_THE_ELDERS_PART_TWO_CODES.theDepthsBeneath,
          ),
          { revealed: true },
        )
        .withLocation(camp, blankLocation('camp'), { revealed: true })
        .withInvestigator(alice, { locationId: camp })
        .withScenarioDecks([explorationDeck])
        .withCard(trap, blankTreachery('trap'), scenarioDeck(explorationDeck))
        .withCard(ghoul, blankEnemy('ghoul'), scenarioDeck(explorationDeck))
        .withCard(thirdTrap, blankTreachery('third_trap'), scenarioDeck(explorationDeck))
        .withCampaign(logCarrying({ alice: [FORGOTTEN_AGE_SUPPLIES.map] }))
        .withTurnOf(alice),
    );

    table.useCardAction(alice, mouth);

    expect(table.state.cards[trap]?.zone).toEqual(encounterDiscard);
    expect(table.state.cards[ghoul]?.zone).toEqual(encounterDiscard);
    expect(table.state.cards[thirdTrap]?.zone).toEqual(scenarioDeck(explorationDeck));
    expect(table.events.at(-1)).toMatchObject({
      type: 'DeckShuffled',
      zone: scenarioDeck(explorationDeck),
    });
  });
});
